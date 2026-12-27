// The notes sung in a recording, in the page's one note editor (ui/daw-notes.js; docs/PITCH.md, "On the screen"). The editor has
// the keys, the grid, the zoom, the fingers and the tools; what is here is what differs: a note is as thick as it is loud, with
// its pitch drawn through it, and its settings are at the top. Every change ends in a sung.* command (ui/os/app/sung.js).
//   S88DawSung(g).part(body, t)   what the editor shows for a track of recordings, or null when it is something to read instead
/* global window, performance, matchMedia, AudioContext, setTimeout, clearTimeout */
(function () {
'use strict';
const msg = window.S88L10n.t, labels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, N = window.S88Sung, { h, icon, slider, menu } = P;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), S = () => M.song, INK = '#1c1e21';
const BAR = 16, SLOW = 0.12; // (a slow drift is what is left of the pitch over this many seconds either side)
Object.assign(P.ICONS, { wave: 'M3 12h2l2-6 3 14 3-18 3 14 2-4h3' });

// ---- a plain tone, to hear a pitch on: the exact one, between the keys or not
let ac = null, ring = null, lastTone = 0;
const hush = () => {
  if (!ring) return;
  const { o, v } = ring;
  ring = null;
  v.gain.cancelScheduledValues(ac.currentTime);
  v.gain.setTargetAtTime(0, ac.currentTime, 0.02);
  o.stop(ac.currentTime + 0.15);
};
const tone = p => {
  if (!window.AudioContext) return;
  if (!ac) ac = new AudioContext();
  ac.resume(); hush(); lastTone = p;
  const o = ac.createOscillator(), v = ac.createGain(), now = ac.currentTime;
  o.setPeriodicWave(ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.5, 0.33, 0.2, 0.12, 0.08])));
  o.frequency.value = 440 * 2 ** ((p - 69) / 12);
  v.gain.setValueAtTime(0, now); v.gain.linearRampToValueAtTime(0.16, now + 0.012); v.gain.setTargetAtTime(0, now + 0.25, 0.12);
  o.connect(v).connect(ac.destination); o.start(); o.stop(now + 1); ring = { o, v };
};

// The web worker returns the tuned take in parts. Keep at most the first
// 600 ms of the dragged note, even when it straddles two parts.
let preview = null;
if (window.S88Web) window.S88Web.onSungPart = (job, from, data) => {
  const p = preview;
  if (!p || p.media !== job.media) return;
  const clip = p.current();
  if (!clip || !window.S88Ops.equal(clip.sung, job.sung)) return;
  const n = N.notes(clip)[p.i];
  const a = Math.max(p.geo.from, N.start(n));
  const b = Math.min(p.geo.from + p.geo.len, N.end(n));
  const length = Math.min(b - a, Math.round(p.geo.rate * 0.6));
  const start = clip.rev ? b - length : a;
  const lo = Math.max(start, from), hi = Math.min(start + length, from + data.length / 2);
  if (hi <= lo) return;
  if (p.job !== job) {
    p.job = job;
    p.buffer = ac.createBuffer(2, length, p.geo.rate);
    p.filled = 0;
  }
  for (let ch = 0; ch < 2; ++ch) {
    const out = p.buffer.getChannelData(ch);
    for (let f = lo; f < hi; ++f) {
      out[clip.rev ? b - f - 1 : f - start] = data[(f - from) * 2 + ch];
    }
  }
  p.filled += hi - lo;
  if (p.released) playPreview(p);
};
function playPreview(p) {
  if (!p.buffer || p.filled !== p.buffer.length) return;
  // An intermediate pitch can finish before the finger comes up.
  if (!window.S88Ops.equal(p.job.sung, p.released.sung)) return;
  preview = null;
  if (p.current() !== p.released) return;
  if (ac.state !== 'running' || performance.now() > p.until) return;
  hush();
  const o = ac.createBufferSource(), v = ac.createGain(), now = ac.currentTime;
  o.buffer = p.buffer;
  const fade = Math.min(0.01, o.buffer.duration / 3);
  v.gain.setValueAtTime(0, now);
  v.gain.linearRampToValueAtTime(0.65, now + fade);
  v.gain.setValueAtTime(0.65, now + o.buffer.duration - fade);
  v.gain.linearRampToValueAtTime(0, now + o.buffer.duration);
  o.connect(v).connect(ac.destination);
  o.start(); ring = { o, v };
  o.onended = () => { if (ring?.o === o) ring = null; };
}

window.S88DawSung = g => {
const { U, nice, color, say, paint, playing } = g;
let can = null, front = null, seek = false, keyStep = 0;
// The editor can be drawn again between repeats of a held key.
const keyId = e => 'sungkey:' + (e.repeat ? keyStep : ++keyStep) + ':' + e.key;
const ctx = () => C.ctx(), whichOf = t => { const l = S().tracks[t].clips || [], k = A.U.audio ? A.U.audio.clip : 0; return l[k] ? k : 0; };
const record = () => g.enter && h('button', { type: 'button', class: 'pl-b', 'data-k': 'sungwave', title: msg('sung-waveform-help'), onclick: () => g.enter('room:recording') }, icon('wave', 16), msg('sung-waveform'));

// ======================================================================= pitches in words
const keysOf = t => { const s = S(), tr = s.tracks[t]; return Array.from({ length: 128 }, (_, n) => A.sung.pitchOf(s, tr, n)); };
const nameOf = (t, n) => { const s = S(), tune = s.tracks[t].tuning || s.tuning, m = tune && labels.microtonalLabel(n, tune, s.key || 0); return m ? m.label : labels.noteName(n); };
/** a pitch as people say it: the nearest key, and how far from it */
const spoken = (t, p) => {
  const keys = keysOf(t); let n = 60; keys.forEach((q, i) => { if (q != null && Math.abs(q - p) < Math.abs((keys[n] ?? 1e9) - p)) n = i; });
  const cents = Math.round((p - (keys[n] ?? p)) * 100), note = nameOf(t, n);
  return cents === 0 ? msg('sung-in-tune', { note }) : msg(cents < 0 ? 'sung-low' : 'sung-high', { note, cents: Math.abs(cents) });
};
const about = (t, n) => (Math.abs(N.pitch(n) - n.was) < 0.005 ? spoken(t, n.was) : msg('sung-moved', { now: spoken(t, N.pitch(n)), was: spoken(t, n.was) }));

// ======================================================================= before there are notes
/** what stands in the editor's place when there is nothing to edit: a sentence, and what can be done */
const page = (body, words, ...acts) => { body.append(h('div', { class: 'none sung-none', role: 'group', 'aria-label': msg('sung-notes') }, h('p', { role: 'status' }, words), h('div', { class: 'sung-acts' }, acts))); return null; };
const listen = (t, k) => {
  const x = S().tracks[t].clips[k]; let job;
  try { job = Promise.resolve(C.exec('sung.find', { t, k })); } catch (e) { job = Promise.reject(e); }
  job.catch(e => { if (!A.sung.of(x.media).why) say(String(e.message || e)); }).then(() => paint());
  paint();
};
/** @returns {any} */
const empty = (body, t, k, x) => {
  const q = A.sung.of(x.media), find = word => h('button', { type: 'button', class: 'pl-b', 'data-k': 'sungfind', onclick: () => listen(t, k) }, icon('voice', 16), word);
  if (q.busy) {
    const secs = h('span'), count = () => { if (!secs.isConnected && secs.dataset.on) return; secs.dataset.on = '1'; secs.textContent = msg('sung-seconds', { count: Math.floor((performance.now() - q.busy?.since || 0) / 1000) }); if (q.busy) setTimeout(count, 1000); };
    body.append(h('div', { class: 'none sung-none' }, h('p', { role: 'status' }, msg('sung-listening', { name: nameClip(t, x) })), h('div', { class: 'sung-wait', role: 'progressbar', 'aria-label': msg('sung-listening-short') }, h('i')), h('p', { class: 'sung-secs', 'aria-hidden': 'true' }, secs),
      h('div', { class: 'sung-acts' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'sungstop', onclick: () => { C.exec('sung.stop', { t, k }); say(msg('sung-stopped')); paint(); } }, msg('sung-stop')))));
    setTimeout(count); return null;
  }
  if (can !== true) A.sung.able().then(v => { if (v !== can) { can = v; paint(); } });
  if (can === false) return page(body, msg('sung-cannot'), record());
  if (q.why) return page(body, { many: msg('sung-chords'), none: msg('sung-nothing') }[q.kind] || msg('sung-failed', { why: q.why }), q.kind !== 'many' && find(msg('sung-listen-again')), record());
  return page(body, msg('sung-start'), find(msg('sung-find')), record());
};
const nameClip = (t, x) => (x.name ? nice(x.name) : nice(S().tracks[t].name));

// ======================================================================= the notes, for the editor
/** what the editor asks of the notes of a clip. Null: something else has been put into body */
const part = (body, t) => {
  const tr = S().tracks[t], k = whichOf(t), x0 = (tr.clips || [])[k];
  if (!x0) return page(body, msg('notes-plays-recordings'), record());
  if (x0.comp) return page(body, msg('sung-of-a-comp'), record());
  if (!A.sung.T.len(x0.media)) return page(body, msg('sung-not-here'), record());
  if (A.sung.of(x0.media).busy || !N.notes(x0).length) return empty(body, t, k, x0);
  const clip = () => (S().tracks[t].clips || [])[k] || x0, list = () => N.notes(clip()), at = { t, k }, touch = matchMedia('(pointer: coarse)').matches;
  const run = (id, a, merge) => C.exec(id, { ...at, ...a }, merge ? { merge } : {}), g0 = A.sung.geo(ctx(), x0);
  const s0 = Math.floor(x0.at / BAR) * BAR, grid = Math.max(BAR, Math.ceil((g0.end - 1e-6) / BAR) * BAR - s0), keys = keysOf(t), col = color(t);
  A.sung.curve(x0).then(fresh => { if (fresh) paint(); });
  const curve = () => A.sung.of(x0.media).curve, sel = () => A.sung.chosen(ctx(), at), pick = idxs => {
    preview = null;
    const result = run('sung.select', { notes: idxs });
    sync();
    return result;
  };
  const nearKey = p => { let n = 60; for (let i = 0; i < 128; ++i) if (keys[i] != null && Math.abs(keys[i] - p) < Math.abs((keys[n] ?? 1e9) - p)) n = i; return n; };
  // the notes as the editor's own kind: a key, a step and a length, so that its rows, its box and its scrolling need nothing new
  let of = null, made = null, places = null;
  const spans = () => { const c = clip(); if (of !== c) { of = c; made = null; const z = A.sung.geo(ctx(), c); places = list().map(n => A.sung.spans(c, z, n).map(q => q.map(v => v - s0))); } return places; };
  const pat = () => { spans(); if (!made) made = { len: grid, notes: list().map((n, i) => { const q = places[i][0]; return { n: nearKey(N.pitch(n)), s: q ? q[0] : -1e6, l: q ? q[1] - q[0] : 0, v: 100, p: 100, far: !q }; }) }; return made; };

  // ---- drawing. v: the editor's view, { rows, RH, x(step), sw(), col }
  let hover = -1, rowsOf = null, mids = null;
  const yOf = (v, p) => { // a pitch between two rows is drawn between them
    if (rowsOf !== v.rows) { rowsOf = v.rows; mids = v.rows.map((n, r) => [keys[n], r]).filter(q => q[0] != null); }
    let a = 0, b = mids.length - 1; if (b < 1) return v.RH / 2; while (b - a > 1) { const m = (a + b) >> 1; if (mids[m][0] >= p) a = m; else b = m; }
    const [p0, r0] = mids[a], [p1, r1] = mids[b], f = p0 === p1 ? 0 : (p0 - p) / (p0 - p1); return (r0 + (r1 - r0) * clamp(f, -0.5, 1.5) + 0.5) * v.RH;
  };
  const pitchAt = (v, y) => { yOf(v, 60); const r = y / v.RH - 0.5; if (mids.length < 2) return mids.length ? mids[0][0] : 60; let i = mids.findIndex(q => q[1] >= r); i = clamp(i < 0 ? mids.length - 1 : i, 1, mids.length - 1); const [p0, r0] = mids[i - 1], [p1, r1] = mids[i]; return p0 + (p1 - p0) * (r - r0) / (r1 - r0); };
  let peakOf = null, peak = 0; const top = c => { if (peakOf !== c) { peakOf = c; peak = -120; for (const d of c.loud) if (d > peak) peak = d; } return peak; };
  /** half how thick a note is where it is so loud */
  const half = (v, db) => v.RH * clamp(0.46 + (db / 30) * 0.4, 0.08, 0.5);
  /** the slow part of the pitch round a point of the curve: its drift, without its vibrato */
  const slow = (c, i, i0, i1) => { const w = Math.max(1, Math.round(SLOW * g0.rate / c.hop)); let sum = 0, n = 0; for (let j = Math.max(i0, i - w); j < Math.min(i1, i + w + 1); ++j) if (c.semis[j] != null) { sum += c.semis[j]; ++n; } return n ? sum / n : null; };
  const shape = (v, n, q) => { // the points of a note: [x, y of its pitch or null, half its thickness]
    const c = curve(), X0 = v.x(q[0]), X1 = v.x(q[1]), mid = yOf(v, N.pitch(n)); if (!c) return [[X0, null, v.RH * 0.36], [X1, null, v.RH * 0.36]].map(p => [...p, mid]);
    const [i0, i1] = N.span(c, n.a, n.b), many = Math.max(1, i1 - i0), step = Math.max(1, Math.floor(many / Math.max(2, (X1 - X0) / 1.5))), out = [], loud = top(c), back = clip().rev;
    for (let i = i0; i < i1; i += step) {
      const p = c.semis[i], s = p == null ? null : slow(c, i, i0, i1), f = (i - i0) / many; let db = -120; for (let j = i; j < Math.min(i1, i + step); ++j) db = Math.max(db, c.loud[j]);
      const y = p == null ? null : yOf(v, N.pitch(n) + (s - n.was) * (n.drift ?? 100) / 100 + (p - s) * (n.vib ?? 100) / 100);
      out.push([X0 + (X1 - X0) * (back ? 1 - f : f), y, half(v, db - loud + (n.gain || 0)), mid]);
    }
    const thick = out.map(z => z[2]); out.forEach((z, j) => { z[2] = (thick[Math.max(0, j - 1)] + thick[j] * 2 + thick[Math.min(thick.length - 1, j + 1)]) / 4; }); if (thick.length > 6) for (const [a, d] of [[0, 1], [out.length - 1, -1]]) { out[a][2] *= 0.45; out[a + d][2] *= 0.75; out[a + 2 * d][2] *= 0.92; } // (its ends are round)
    if (back) out.reverse(); if (!out.length) return [[X0, null, 3, mid], [X1, null, 3, mid]]; out[0][0] = X0; if (out.length > 1) out[out.length - 1][0] = X1; else out.push([X1, null, out[0][2], mid]); return out;
  };
  const blob = (c, pts, dy = 0) => { c.beginPath(); pts.forEach(([X, , r, m], i) => (i ? c.lineTo(X, m + dy - r) : c.moveTo(X, m + dy - r))); for (let i = pts.length; i--;) c.lineTo(pts[i][0], pts[i][3] + dy + pts[i][2]); c.closePath(); };
  let label = null, sync = () => {};
  const draw = (c, v, seen) => {
    sync();
    const l = list(), on = new Set(sel()), p = spans(); label = null; c.lineJoin = 'round';
    l.forEach((n, i) => p[i].forEach((q, pass) => {
      const X0 = v.x(q[0]), X1 = v.x(q[1]); if (X1 < seen[0] - 20 || X0 > seen[1] + 20) return;
      const pts = shape(v, n, q), mid = pts[0][3], mine = on.has(i); c.save(); if (pass) c.globalAlpha = 0.35;
      const from = yOf(v, n.was), ghost = !pass && (Math.abs(from - mid) > 1.5 || n.start != null || n.end != null);
      if (ghost) { const [a, b] = sungAt(n); c.setLineDash([3, 3]); c.strokeStyle = '#6a7073'; c.lineWidth = 1.25; const w = v.x(b - s0) - v.x(a - s0); blob(c, pts.map(z => [v.x(a - s0) + (z[0] - X0) / Math.max(1, X1 - X0) * w, 0, z[2], z[3]]), from - mid); c.stroke(); c.setLineDash([]); }
      blob(c, pts); c.fillStyle = `color-mix(in srgb, ${col} ${mine ? 78 : 52}%, #fff)`; c.fill(); c.strokeStyle = mine ? INK : `color-mix(in srgb, ${col} 82%, #000)`; c.lineWidth = mine ? 2.25 : 1; c.stroke();
      c.beginPath(); let pen = false; for (const [X, y] of pts) { if (y == null) { pen = false; continue; } if (pen) c.lineTo(X, y); else c.moveTo(X, y); pen = true; } c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); c.restore();
      if (!pass && (on.size ? mine && on.size === 1 : i === hover)) label = [n, X0, mid - v.RH * 0.5, mid + v.RH * 0.5];
    }));
    if (label) said(c, v, seen, ...label);
  };
  /** where a note was sung, on the song */
  const sungAt = n => { const c = clip(), q = A.sung.spans(c, A.sung.geo(ctx(), c), { a: n.a, b: n.b })[0]; return q || [s0, s0]; };
  /** the note's pitch in words, over it, inside what is seen */
  const said = (c, v, [a, b, u], n, X, hi, lo) => {
    c.font = '600 12px "Avenir Next", system-ui, sans-serif'; c.textBaseline = 'middle'; const words = spoken(t, N.pitch(n)), w = c.measureText(words).width + 16, x = clamp(X, a + 4, Math.max(a + 4, b - w - 4)), y = hi - 30 > u + 4 ? hi - 30 : lo + 8;
    c.fillStyle = INK; c.beginPath(); c.roundRect(x, y, w, 22, 6); c.fill(); c.fillStyle = '#fff'; c.fillText(words, x + 8, y + 11.5);
  };

  // ---- the hand
  // Each end has 44 px under a finger. On a short note put more of
  // that reach outside, leaving at least half the note for moving it.
  const edge = width => Math.min(touch ? 22 : 8, width / 4);
  const hit = (v, w) => {
    const p = spans(), sy = Math.max(v.RH / 2, touch ? 22 : 9);
    let best = -1, far = Infinity;
    list().forEach((n, i) => {
      const q = p[i][0]; if (!q) return;
      const left = v.x(q[0]), right = v.x(q[1]);
      const dx = Math.max(0, left - w.X, w.X - right);
      const dy = Math.abs(w.Y - yOf(v, N.pitch(n)));
      if (dx > (touch ? 44 - edge(right - left) : 5) || dy > sy) return;
      const d = dx * 2 + dy;
      if (d < far) { far = d; best = i; }
    });
    return best;
  };
  const endAt = (v, i, X) => {
    const q = spans()[i][0], left = v.x(q[0]), right = v.x(q[1]);
    const inside = edge(right - left);
    return X < left + inside ? -1 : X > right - inside ? 1 : 0;
  };
  const speak = i => { const n = list()[i], K = window.S88Keymaps; if (n && K) K.announce(about(t, n)); };
  const sound = p => { if (!playing() && Math.abs(p - (ring ? lastTone : -1)) > 0.01) tone(p); };
  /** a press on a note, or beside one. d: the editor's drag, box and where */
  const down = (v, ev, w, i, id, d) => {
    preview = null;
    const z = d.tool();
    if (z === 4) { const kill = e => { const j = hit(v, d.where(e)); if (j >= 0) run('sung.remove', { notes: [j] }, id); }; kill(ev); return d.drag(ev, kill); }
    if (z === 5) { if (i >= 0) { run('sung.split', { notes: [i], at: s0 + w.s }); paint(); } return; }
    if (z === 6) { if (i >= 0) { run('sung.join', { notes: [i] }); paint(); } return; }
    if (i < 0) return d.lasso(ev);
    if (ev.shiftKey) { pick(sel().includes(i) ? sel().filter(j => j !== i) : [...sel(), i]); return paint(); }
    hover = -1;
    if (!sel().includes(i)) pick([i]);
    const idx = sel(), was = list().slice(), n0 = was[i], p0 = N.pitch(n0);
    const q0 = spans()[i][0], end = z === 7 ? 0 : endAt(v, i, w.X);
    let way = end ? 'time' : '', moved = false;
    sound(p0);
    const current = () => {
      if (playing() || U.t !== t || !front?.body.isConnected || front.t !== t || front.k !== k) return null;
      const x = S().tracks[t]?.clips?.[k];
      return x?.media === x0.media && sel().includes(i) ? x : null;
    };
    if (ac && window.S88Web && !playing()) preview = { current, i, geo: g0, media: x0.media };
    d.drag(ev, e => {
      const q = d.where(e), dx = q.X - w.X, dy = q.Y - w.Y;
      if (!moved && Math.hypot(dx, dy) < (end ? 3 : 5)) return;
      moved = true;
      if (z === 7) return void run('sung.set', { notes: idx, gain: clamp(Math.round(((n0.gain || 0) - dy / 4) * 2) / 2, -60, 24) }, id);
      way = way || (Math.abs(dx) > Math.abs(dy) ? 'time' : 'pitch');
      if (way === 'pitch') { const by = Math.abs(dy) < v.RH * 0.35 ? 0 : pitchAt(v, yOf(v, p0) + dy) - p0; run('sung.move', { notes: idx, by, was, ...(by && !e.altKey ? { snap: 'key' } : {}) }, id); return sound(N.pitch(list()[i])); }
      const c = e.altKey ? 0 : d.snap(), from = s0 + (end > 0 ? q0[1] : q0[0]), to = from + dx / v.sw(), there = Math.abs(dx) < 3 ? from : c ? Math.round(to / c) * c : to;
      run('sung.time', end ? { notes: [i], [end < 0 ? 'start' : 'end']: there, was } : { notes: idx, by: there - from, was }, id);
    }, e => {
      if (!moved && idx.length > 1 && e.type === 'pointerup') pick([i]);
      speak(i);
      const p = preview;
      if (!p || p.current !== current) return;
      const x = current();
      if (e.type !== 'pointerup' || !x || window.S88Ops.equal(n0, N.notes(x)[i])) {
        preview = null;
        return;
      }
      p.released = x;
      p.until = performance.now() + 600;
      setTimeout(() => { if (preview === p) preview = null; }, 600);
      M.flush?.();
      playPreview(p);
    });
  };
  const nearest = i => { run('sung.snap', { notes: sel().includes(i) ? sel() : [i] }); sound(N.pitch(list()[i])); speak(i); };
  const move = (v, w, el) => { const i = hit(v, w); el.style.cursor = i < 0 ? '' : endAt(v, i, w.X) ? 'ew-resize' : 'grab'; if (i === hover) return false; hover = i; return true; };
  const leave = () => { const was = hover; hover = -1; return was >= 0; };

  // ---- everything a hand can do to the notes that are chosen, or to all of them
  const others = () => S().tracks.map((q, j) => [q, j]).filter(([q]) => q.mode !== 3 && q.mode !== 4), wait = p => Promise.resolve(p).catch(e => say(String(e.message || e))).then(() => paint());
  const go = (label, id, a, more) => ({ label, off: !C.when(id, { ...at, ...a }), go: () => { wait(run(id, a)); }, ...more });
  const scope = () => {
    const chosen = sel();
    return chosen.length ? chosen : A.sung.played(ctx(), clip());
  };
  const restoreWord = () => sel().length === 1 ? msg('sung-restore-one')
    : sel().length ? msg('sung-restore-chosen') : msg('sung-restore-all');
  const tuneWord = () => sel().length === 1 ? msg('sung-tune-one')
    : sel().length ? msg('sung-tune-chosen') : msg('sung-tune-all');
  const again = el => {
    const start = () => listen(t, k);
    if (!A.sung.replacesEdits(clip())) return start();
    menu(el, [
      { head: msg('sung-replace-help') },
      { label: msg('app-cancel'), go: () => el.focus() },
      { label: msg('sung-replace'), bad: true, go: start },
    ], { label: msg('sung-listen-again') });
  };
  const actions = el => menu(el, [
    { head: sel().length ? msg('count-notes', { count: sel().length }) : msg('sung-all-the-notes') },
    go(tuneWord(), 'sung.snap', { notes: scope() }),
    go(msg('sung-to-the-grid'), 'sung.quantise', { grid: d0.snap() || 2 }),
    scope().some(i => N.edited(list()[i])) &&
      go(restoreWord(), 'sung.reset', { notes: scope() }), '-',
    go(msg('sung-write-notes'), 'sung.notes', {}), { label: msg('sung-match'), off: !others().length, go: () => menu(el, [{ head: msg('sung-match-head') }, ...others().map(([q, j]) => go(nice(q.name), 'sung.match', { from: j, octave: true }))], { label: msg('sung-match') }) },
    { label: msg('sung-harmony'), off: !C.when('sung.harmony', at), go: () => menu(el, [[2, 'sung-third-above'], [-2, 'sung-third-below'], [4, 'sung-fifth-above'], [-3, 'sung-fourth-below'], [7, 'sung-octave-above'], [-7, 'sung-octave-below']].map(([by, w]) => go(msg(w), 'sung.harmony', { by })), { label: msg('sung-harmony') }) }, '-',
    { label: msg('sung-listen-again'), go: () => again(el) },
  ], { label: msg('sung-more') });
  let d0 = { snap: () => 1 }, asked = 0;
  // (the engine makes the new sound by itself, and the last one plays until it is there: a word says so)
  const wait1 = h('span', { class: 'sung-making' }), making = () => {
    const now = performance.now(); if (now - asked < 500 || can === false) return; asked = now;
    Promise.resolve(M.call('sungState', {})).then(q => { if (!q || typeof q !== 'object') { can = false; return; } wait1.textContent = (q.making || []).includes(x0.media) ? msg('sung-making') : ''; }, () => { can = false; });
  };
  const rightClick = (v, ev, i) => { if (i >= 0 && !sel().includes(i)) pick([i]); actions({ getBoundingClientRect: () => ({ left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY }), focus() {} }); };
  /** the sliders at the top: for what is chosen, or for every note the clip plays */
  const knobs = redraw => {
    const right = A.sung.pitches(S(), S().tracks[t]);
    const words = h('b', { class: 'sung-word', role: 'status' });
    let previous, selected;
    const action = (id, command) => h('button', {
      type: 'button', class: 'pl-b', 'data-k': id,
      onclick: () => {
        // A selection change awaiting paint must never widen a restore.
        if (!window.S88Ops.equal(sel(), selected)) return redraw();
        run(command, { notes: selected.length ? selected : 'all' });
        redraw(); paint();
      },
    });
    const tune = action('sungsnap', 'sung.snap');
    const restore = action('sungrestore', 'sung.reset');
    const help = h('span', null, msg('sung-restore-help'));
    restore.title = help.textContent;
    const rows = [];
    const row = (id, name, tip, get, o, set) => {
      const input = h('input', {
        class: 'pl-in', type: 'text', inputmode: o.min < 0 ? 'text' : 'decimal',
        'aria-label': msg('hw-controls-value-of', { name }),
      });
      let value, gesture;
      const bar = slider({
        id: 'sung' + id, label: name, about: tip, color: col, ...o,
        set: (x, drag) => {
          set(x, drag.startsWith('key:') ? gesture : drag);
          redraw();
        },
        done: paint,
      });
      const show = () => { input.value = o.format(value); };
      input.onfocus = () => { input.value = String(value); input.select(); };
      input.onclick = () => input.select();
      input.onblur = () => {
        if (!input.isConnected || !window.S88Ops.equal(sel(), selected)) return;
        const raw = input.value.trim().replace(/−/g, '-').replace(',', '.').replace(/%$/, '').trim();
        show();
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return;
        const n = clamp(Math.round(Number(raw)), o.min ?? 0, o.max);
        if (n === value) return;
        set(n); redraw(); paint();
      };
      input.onkeydown = e => {
        e.stopPropagation();
        if (e.key === 'Escape') input.value = String(value);
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          bar.focus({ preventScroll: true });
        }
      };
      bar.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        gesture = keyId(e);
        if (!/^[0-9.,+-]$/.test(e.key) && e.key !== 'Enter') return;
        e.stopPropagation(); e.preventDefault();
        input.focus({ preventScroll: true });
        if (e.key !== 'Enter') {
          input.value = e.key;
          input.setSelectionRange(1, 1);
        }
      }, true);
      rows.push(notes => {
        value = get(notes);
        bar.sees(value);
        show();
      });
      return h('div', { class: 'sung-set', title: tip },
        h('span', null, name, input), bar);
    };
    const mean = (f, or) => notes => notes.length
      ? Math.round(notes.reduce((s, n) => s + (n[f] ?? or), 0) / notes.length) : or;
    const per = v => msg('sung-percent', { value: v });
    const put = f => (x, drag) => run('sung.set', { notes: scope(), [f]: x }, drag);
    let start, lastDrag;
    const snap = (amount, drag) => {
      if (!drag || drag !== lastDrag) start = list();
      lastDrag = drag;
      run('sung.snap', { notes: scope(), amount, was: start }, drag);
    };
    const controls = h('div', { class: 'sungbar', role: 'group', 'aria-label': msg('sung-settings') },
      h('div', { class: 'sung-head' }, h('div', null, words, ' ', wait1),
        h('div', { class: 'sung-actions' }, tune, restore), help),
      row('tune', msg('sung-tune'), msg('sung-tune-help'), notes => N.tuned(notes, right),
        { max: 100, format: per }, snap),
      row('vib', msg('sung-vibrato'), msg('sung-vibrato-help'), mean('vib', 100),
        { max: 200, def: 100, format: per }, put('vib')),
      row('drift', msg('sung-drift'), msg('sung-drift-help'), mean('drift', 100),
        { max: 100, def: 100, format: per }, put('drift')),
      row('throat', msg('sung-throat'), msg('sung-throat-help'), mean('throat', 0),
        { min: -12, max: 12, def: 0, format: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) },
        put('throat')));
    // During a drag the grid redraws in place. Keep its controls in step
    // without replacing the element that has the pointer or keyboard.
    sync = () => {
      const chosen = sel(), all = list();
      if (previous === all && window.S88Ops.equal(selected, chosen)) return;
      previous = all; selected = chosen;
      const notes = scope().map(i => all[i]), count = notes.length;
      words.textContent = chosen.length === 1 ? msg('sung-selected-note', { note: about(t, notes[0]) })
        : chosen.length ? msg('sung-chosen', { count }) : msg('sung-every', { count });
      tune.textContent = tuneWord();
      restore.textContent = restoreWord();
      restore.hidden = !notes.some(N.edited);
      restore.closest('.sung-head').classList.toggle('plain', restore.hidden);
      rows.forEach(update => update(notes));
    };
    sync();
    return controls;
  };
  const buttons = () => [record(), h('button', { type: 'button', class: 'pl-b', 'data-k': 'sungmore', 'aria-haspopup': 'menu', onclick: e => actions(e.currentTarget) }, msg('sung-more-button'), icon('down', 13))];

  // ---- the keys
  const next = by => { const all = A.sung.played(ctx(), clip()), i = by === -9 ? 0 : by === 9 ? all.length - 1 : sel().length ? all.indexOf(sel()[by < 0 ? 0 : sel().length - 1]) + by : by < 0 ? all.length - 1 : 0, j = all[clamp(i, 0, all.length - 1)]; pick([j]); sound(N.pitch(list()[j])); speak(j); return [j]; };
  const key = e => {
    const cmd = e.metaKey || e.ctrlKey, big = e.shiftKey, l = sel(), k1 = e.key;
    if (cmd && k1.toLowerCase() === 'a') return pick(A.sung.played(ctx(), clip())), true; if (cmd) return false;
    const step = { PageDown: 1, PageUp: -1, Home: -9, End: 9 }[k1]; if (step) return next(step);
    if (k1 === 'Escape') return l.length ? (pick([]), true) : false;
    if (!l.length) return /^Arrow/.test(k1) ? next(/Right|Up/.test(k1) ? 1 : -1) : false;
    const up = { ArrowUp: 1, ArrowDown: -1 }[k1], on = { ArrowRight: 1, ArrowLeft: -1 }[k1], id = keyId(e);
    if (up) { run('sung.move', e.altKey ? { cents: up * 10 } : big ? { by: up * 12 } : { steps: up }, id); sound(N.pitch(list()[l[0]])); speak(l[0]); return true; }
    if (on) { run('sung.time', { by: on * (big ? 4 : e.altKey ? 0.1 : d0.snap() || 0.25) }, id); return true; }
    if (k1 === 'Enter') { nearest(l[0]); return true; }
    if (/^(Backspace|Delete)$/.test(k1)) { run('sung.remove', {}); return true; }
    return false;
  };
  front = { t, k, body, key: e => { const r = key(e); if (r) { seek = true; paint(); } return !!r; } };
  /** the note the keys chose or moved, brought to where it is seen */
  const reveal = (e, v, left, top) => {
    if (!seek) return; seek = false; const i = sel()[0], q = i != null && spans()[i]?.[0]; if (!q) return;
    const y = yOf(v, N.pitch(list()[i])), X0 = v.x(q[0]), X1 = v.x(q[1]), w = e.clientWidth - left, room = e.clientHeight - top;
    if (y - v.RH * 1.5 < e.scrollTop || y + v.RH > e.scrollTop + room) e.scrollTop = y - room / 2;
    if (X0 < e.scrollLeft || X1 > e.scrollLeft + w) e.scrollLeft = X0 - w / 4;
  };
  making(); return { k, t, s0, making, reveal, grid, pat, sel, pick, draw, hit, down, move, leave, nearest, rightClick, knobs, buttons, hear: n => { const p = keys[n]; if (p != null) tone(p); }, lent: d => { d0 = d; }, rowH: (room, rows) => { const on = list().filter((n, i) => places[i]?.length).map(n => rows.indexOf(nearKey(n.was))).filter(r => r >= 0); return Math.round(clamp(room / (Math.max(...on, 0) - Math.min(...on, rows.length) + 6), touch ? 30 : 18, 36)); }, // (tall enough to see a few cents, when what was sung fits: by where it was sung, so that moving a note changes no size)
    key: ['s', t, k, x0.media].join('.'), name: nameClip(t, x0),
    at: () => { const s = M.heardSteps ? M.heardSteps() : 0; return s >= s0 && s < s0 + grid ? s - s0 : null; }, clips: (tr.clips || []).length };
};
/** the keys, while the notes of a recording are in front */
const keys = e => (front && front.t === U.t && front.k === whichOf(U.t) && N.notes(S().tracks[U.t].clips[front.k]).length ? front.key(e) : false);
return { part, keys };
};
})();
