// THE PICTURE ON AN EFFECT (docs/PICTURES.md): what it does to sound, measured by playing a test through it in an engine of its
// own (ui/kit/fx-measure.js, in a Worker, never the one that plays), and drawn here as the page draws a curve, with a handle.
//   S88FxPictures.view(o)       an element as large as what holds it. It follows the song, and the song follows its handle
//   S88FxPictures.draw(d, w, h) what was measured, as SVG text
// o: {id, song() the song, get() the insert, or the shared effect, send: it is one of those, color, nice(name),
//     near: only the knobs of its own tile are its, knob(k) the data-k of the setting's own knob, put(k, value, merge, label) how a setting is changed (k: a number, or 'div'), done()}
// The handle turns two settings, one across and one up. The knobs of the two turn with it, and it goes where a knob takes it. One drag
// is one step of undo, by its merge word. A picture costs the page a message and a drawing. The measuring is the Worker's,
// which starts at the first effect that is not as it came, and stops when it has had nothing to do for some seconds, for its engine holds 700 MB.
(function (root) {
'use strict';
const doc = root.document, X = root.S88FxMeasure;
const HERE = doc && doc.currentScript && /\/kit\/[^/]*$/.test(doc.currentScript.src) ? doc.currentScript.src.replace(/[^/]*$/, '') : 'kit/'; // (joined with others in a build, it is not in kit/)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const M = () => root.S88 || {}, kindOf = u => (u.type === 'AUTO-TALENT' ? 'snap' : X.kindOf(u));

// ================================================================== the pictures at the settings an effect starts with
let start = null, startWait = null;
const ready = () => startWait || (startWait = fetch(HERE + 'fx-start.json').then(r => r.json()).then(d => { start = d; }).catch(() => { startWait = null; }));
const ALIKE = ['decay', 'response', 'transfer', 'pitch', 'field', 'drift', 'taps']; // (the same at any tempo, at those settings)
/** AUTO-TALENT follows the track's notes, which a test has none of: its map of notes from its own settings (FxPack.cpp, snap) */
function snapped(u) {
  const key = Math.round(u.p[0]) || 0, set = [0xAB5, 0x5AD, 0x295][clamp(Math.round(u.p[1]) || 0, 0, 2)], amount = clamp(u.p[3] == null ? 100 : u.p[3], 0, 100) / 100, x = [], y = [];
  for (let n = 0; n <= 12; ++n) { const rel = ((n - key) % 12 + 12) % 12; let s = 0; for (let d = 0; d <= 6; ++d) { if ((set >> ((rel - d + 12) % 12)) & 1) { s = -d; break; } if ((set >> ((rel + d) % 12)) & 1) { s = d; break; } } x.push(n); y.push(n + s * amount); }
  return { kind: 'snap', x, y, modelled: true };
}
/** what the settings alone say, without asking the engine: null if they do not */
function known(u) {
  if (u.type === 'AUTO-TALENT') { const key = keyOf(u); if (!kept.has(key)) kept.set(key, snapped(u)); return kept.get(key); }
  if (u.view) return null;
  const d = start && start[u.type], t = d && (M().INSERT_TYPES || []).find(q => q.name === u.type);
  if (!t || u.sync != null || (u.mode | 0) || (u.mix != null && u.mix < 100 && d.kind !== 'decay') || (u.steps != null && u.steps !== 0xffff) || (u.bpm !== 120 && !ALIKE.includes(d.kind))) return null;
  return t.params.every((q, i) => Number(u.p[i]) === q.def) ? d : null;
}

// ================================================================== the measuring
/** @type {Map<string, any>} the last 300 pictures */ const kept = new Map();
/** @type {Map<string, any>} what is waited for: the unit */ const want = new Map();
/** @type {Set<any>} the pictures on the page */ const views = new Set();
let worker = null, busy = null, idle = 0, nextId = 1, lost = false;
const keyOf = u => JSON.stringify([u.type, u.p, u.mode | 0, u.mix == null ? 100 : Math.round(u.mix), [u.sync, u.div], u.type === 'TRANCE GATE' ? u.steps : 0, u.fir || 0, u.rows || 0, u.ir || 0, u.micro ? [u.micro.name, u.micro.spl, u.micro.code && u.micro.code.length, u.picture] : 0, u.bpm, u.view ? [u.view, u.turn, u.hears, u.odd] : u.turn || 0, u.view === 'notes' || u.type === 'RESONATOR' || u.type === 'HARMONIZER' || u.type === 'RING MOD' ? [u.key, u.scale] : 0]);
function hire() {
  if (worker || lost) return worker;
  if (typeof Worker === 'undefined' || root.__JUCE__) { lost = true; return null; } // (an app or a plug-in has no engine for the page)
  try { worker = new Worker(HERE + 'fx-measure.js'); } catch (e) { lost = true; return null; }
  worker.onmessage = ev => { const d = ev.data, b = busy; busy = null; if (b && d.id === b.id) { if (d.error) root.S88Faults.warn('the picture of ' + b.u.type, d.error); keep(b.key, d.error ? { kind: 'none' } : d.data); } next(); };
  worker.onerror = e => { worker = null; lost = true; if (busy) want.set(busy.key, busy.u); busy = null; next(); };
  return worker;
}
function keep(key, data) { kept.delete(key); kept.set(key, data); if (kept.size > 300) kept.delete(kept.keys().next().value); for (const v of views) if (v.key === key) v.show(true); else v.passed?.(key, data); }
function next() {
  clearTimeout(idle); if (busy) return;
  for (const key of want.keys()) if (![...views].some(v => v.key === key)) want.delete(key); // (a place a drag has gone past is not measured)
  const key = [...want.keys()].pop();
  if (!key) { idle = setTimeout(() => { if (worker && !busy) { worker.terminate(); worker = null; } }, 8000); return; }
  const u = want.get(key), id = nextId++; want.delete(key); busy = { id, key, u };
  if (hire()) worker.postMessage({ id, job: u }); else fallback(u).then(d => { busy = null; keep(key, d); next(); });
}
/** @returns the picture's data, or null and it is on its way */
function dataFor(u, key) {
  const had = kept.get(key) || known(u); if (had) return had;
  if (!(busy && busy.key === key)) { want.set(key, u); next(); } return null;
}

// Where there is no engine to ask (the plugin): the machine's own test (S88Effect.probe) on an SPL effect, and on an insert
// that has a port to the DSP's microcode. The others show the settings they start with, or nothing.
let probeWait = null;
const script = src => new Promise((ok, no) => { const s = doc.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); doc.head.append(s); });
const loadProbe = () => probeWait || (probeWait = (async () => { for (const f of ['micro', 'micro-note', 'spl-bands', 'spl-effect', 'spl-mangle', 'micro-ported']) if (!(f === 'micro' && root.S88Micro) && !(f === 'spl-effect' && root.S88Effect)) await script(HERE + '../os/core/' + f + '.js'); })());
async function fallback(u) {
  try {
    const m = M(), line = (m.FX_PICTURE || {})[u.type], kind = u.type === 'USER' ? u.picture : line && line.split(' ')[0];
    if (!kind || (u.mode | 0)) return { kind: 'none' };
    await loadProbe();
    const prog = u.type === 'USER' ? u.micro : root.S88Micro.PORTED[(m.FX_PICTURE_BY || {})[u.type] || u.type]; if (!prog) return { kind: 'none' };
    const ps = u.type === 'USER' ? null : m.INSERT_TYPES.find(q => q.name === u.type).params, d = root.S88Effect.probe(prog, ps ? u.p.map((v, i) => (ps[i] ? v * 100 / (ps[i].max || 100) : v)) : u.p, kind, { bpm: u.bpm });
    if (kind === 'taps') return { kind, beats: d.beats, left: d.env, right: d.env, taps: d.taps.map(q => Math.min(d.env.length - 1, Math.round(q.t / d.beats * d.env.length))) };
    if (kind === 'response') return { kind, hz: d.hz, curves: [d.db], beats: 0 };
    if (kind === 'transfer') return d.scale === 'db' ? { kind: 'level', x: d.x, y: d.y } : { kind, x: d.x, y: d.y };
    if (kind === 'cycle') return { kind, beats: d.beats, secs: d.beats * 60 / u.bpm, left: d.left, right: d.right };
    return { kind, hz: [100, 10000], width: [d.width, d.width], pan: [d.pan, d.pan] };
  } catch (e) { return { kind: 'none' }; }
}

// ================================================================== the drawing
const f1 = v => (Math.round(v * 10) / 10).toString();
const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('');
const secsText = s => (s < 0.995 ? Math.round(s * 1000) + ' ms' : f1(s) + ' s');
/** SVG text for data in w by h pixels, and what in it moves. o.bare: no words, for a small one */
function draw(d, w, h, o = {}) {
  const bare = !!o.bare || h < 60, pad = bare ? 3 : 9, foot = bare ? 0 : 13, x0 = pad, x1 = w - pad, y0 = pad, y1 = h - pad - foot, W = x1 - x0, H = y1 - y0, out = [];
  const line = (a, b, c, e, cls) => out.push(`<path class="${cls}" d="M${f1(a)} ${f1(b)}L${f1(c)} ${f1(e)}"/>`), put = (dd, cls) => out.push(`<path class="${cls}" d="${dd}"/>`);
  const say = (x, y, t, anchor) => { if (!bare) out.push(`<text x="${f1(x)}" y="${f1(y)}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(t)}</text>`); };
  const under = (x, t, anchor) => say(x, h - 7, t, anchor), up = f => y1 - clamp(f, 0, 1) * H;
  const wave = (b, a, X0, X1, scale) => { const my = (y0 + y1) / 2, n = b.length, at = i => X0 + (X1 - X0) * i / (n - 1), y = v => my - clamp(v * scale, -1, 1) * H / 2; put(path(a.map((v, i) => [at(i), y(v)])), 'fx-line'); put(path(b.map((v, i) => [at(i), y(v)])), 'fx-was'); };
  const hits = (q, X0, X1) => { const my = (y0 + y1) / 2, n = q.after.hi.length, top = Math.max(0.5, ...q.after.hi, ...q.before.hi, ...q.after.lo.map(v => -v)), y = v => my - v / top * H / 2, at = i => X0 + (X1 - X0) * (i + 0.5) / n;
    for (let b = 0; b <= 4; ++b) line(X0 + (X1 - X0) * b / 4, y0, X0 + (X1 - X0) * b / 4, y1, 'fx-grid');
    const both = s => path(s.hi.map((v, i) => [at(i), y(v)]).concat(s.lo.map((v, i) => [at(i), y(v)]).reverse())) + 'Z'; put(both(q.after), 'fx-fill'); put(path(q.before.hi.map((v, i) => [at(i), y(v)])), 'fx-was'); put(path(q.before.lo.map((v, i) => [at(i), y(v)])), 'fx-was');
    return top; };
  let now = null, right = x1; // (right: where the drawing the settings turn ends, if it is one of two)
  switch (d.kind) {
    case 'taps': {
      const n = d.left.length, two = d.left.some((v, i) => Math.abs(v - d.right[i]) > 0.02), top = Math.max(1, ...d.left, ...d.right), mid = two ? (y0 + y1) / 2 : y1, tall = two ? H / 2 : H, step = d.beats > 8 ? 4 : d.beats >= 2 ? 1 : 0.25;
      for (let b = 0; b <= d.beats + 1e-6; b += step) { line(x0 + W * b / d.beats, y0, x0 + W * b / d.beats, y1, 'fx-grid'); if (b < d.beats) under(x0 + W * b / d.beats + (b ? 0 : -1), step < 1 ? (b ? b * 4 + '/16' : '0') : String(b + 1), b ? 'middle' : ''); }
      line(x0, mid, x1, mid, 'fx-axis');
      const area = (s, dir) => 'M' + f1(x0) + ' ' + f1(mid) + s.map((v, i) => 'L' + f1(x0 + W * (i + 0.5) / n) + ' ' + f1(mid - dir * v / top * tall)).join('') + 'L' + f1(x1) + ' ' + f1(mid) + 'Z';
      put(area(d.left, 1), 'fx-fill'); if (two) put(area(d.right, -1), 'fx-fill');
      for (const c of d.taps) { const x = x0 + W * c / n; line(x, mid - d.left[c] / top * tall, x, two ? mid + d.right[c] / top * tall : mid, 'fx-stem'); }
      line(x0 + 0.5, mid - tall / top, x0 + 0.5, two ? mid + tall / top : mid, 'fx-was fx-dry'); // (the sound as it went in)
      if (two && !bare) { say(x1, y0 + 8, 'L', 'end'); say(x1, y1 - 1, 'R', 'end'); }
      now = { beats: d.beats, x0, x1, y0, y1 }; break;
    }
    case 'decay': {
      if (!d.all.length) break;
      const n = d.all.length, y = v => up((v + 60) / 60), at = i => x0 + W * (i + 0.5) / n, step = d.secs > 2 ? 1 : d.secs > 1 ? 0.5 : d.secs > 0.5 ? 0.25 : d.secs / 5;
      const each = Math.ceil(50 / (W * step / d.secs)); for (let k = 0, s = 0; s <= d.secs + 1e-6; s = ++k * step) { line(x0 + W * s / d.secs, y0, x0 + W * s / d.secs, y1, 'fx-grid'); if (s && !(k % each) && s < d.secs - 1e-6) under(x0 + W * s / d.secs, secsText(s), 'middle'); }
      line(x0, y1, x1, y1, 'fx-axis');
      put('M' + f1(x0) + ' ' + f1(y1) + d.all.map((v, i) => 'L' + f1(at(i)) + ' ' + f1(y(v))).join('') + 'L' + f1(x1) + ' ' + f1(y1) + 'Z', 'fx-fill');
      put(path(d.all.map((v, i) => [at(i), y(v)])), 'fx-line'); put(path(d.top.map((v, i) => [at(i), y(v)])), 'fx-thin'); // (thin: the highs)
      say(x1, y0 + 8, d.endless ? 'over 6 s' : secsText(d.t60), 'end'); break;
    }
    case 'response': {
      const hi = Math.max(12, Math.ceil(Math.max(...d.curves.map(c => Math.max(...c))) / 6) * 6), lo = -36, y = v => up((v - lo) / (hi - lo)), h0 = d.hz[0], h1 = d.hz[d.hz.length - 1], at = f => x0 + W * Math.log(f / h0) / Math.log(h1 / h0), lines = d.curves.map(c => path(c.map((v, i) => [at(d.hz[i]), y(v)])));
      for (const [f, t] of [[100, '100'], [1000, '1k'], [10000, '10k']]) if (f > h0 && f < h1) { line(at(f), y0, at(f), y1, 'fx-grid'); under(at(f), t + (f === 100 ? ' Hz' : ''), 'middle'); }
      line(x0, y(0), x1, y(0), 'fx-was');
      if (lines.length > 1) { const T = d.curves.length, most = d.hz.map((_, i) => Math.max(...d.curves.map(c => c[i]))), least = d.hz.map((_, i) => Math.min(...d.curves.map(c => c[i])));
        put(path(most.map((v, i) => [at(d.hz[i]), y(v)]).concat(least.map((v, i) => [at(d.hz[i]), y(v)]).reverse())) + 'Z', 'fx-fill'); for (const k of [T >> 2, T >> 1, (3 * T) >> 2]) put(lines[k], 'fx-thin'); }
      put(lines[0], 'fx-line'); if (lines.length > 1 && d.beats) now = { beats: d.beats, lines }; break;
    }
    case 'transfer': case 'level': {
      const more = !bare && W > 130 && (d.after || d.cents), side = more ? Math.min(W * 0.46, H * 1.7) : W, xa = x0, xb = x0 + side;
      if (d.kind === 'transfer') { const m = Math.max(0.25, Math.min(1.5, Math.max(...d.y.map(Math.abs)))), px = v => xa + (v + 1) / 2 * (xb - xa), py = v => (y0 + y1) / 2 - v / Math.max(m, 0.25) * H / 2;
        line((xa + xb) / 2, y0, (xa + xb) / 2, y1, 'fx-grid'); line(xa, (y0 + y1) / 2, xb, (y0 + y1) / 2, 'fx-grid'); const k = Math.min(1, m); line(px(-k), py(-k), px(k), py(k), 'fx-was'); put(path(d.x.map((v, i) => [px(v), py(d.y[i])])), 'fx-line'); if (!bare) { under(xa, 'in'); say(xa, y0 + 8, 'out'); } }
      else { const lo = -60, hi = Math.max(0, Math.ceil(Math.max(...d.y) / 6) * 6), px = v => xa + (v - lo) / -lo * (xb - xa), py = v => up((v - lo) / (hi - lo)); for (const v of [-40, -20]) { line(px(v), y0, px(v), y1, 'fx-grid'); line(xa, py(v), xb, py(v), 'fx-grid'); if (side > 150 || v === -40) under(px(v), String(v), 'middle'); } under(xb, '0 dB', 'end'); line(px(lo), py(lo), px(0), py(0), 'fx-was');
        put(path(d.x.map((v, i) => [px(v), py(d.y[i])]).filter((q, i) => d.x[i] >= lo)), 'fx-line'); }
      if (more) { right = xb; const xc = xb + 12; line(xb + 6, y0, xb + 6, y1, 'fx-axis');
        if (d.kind === 'level') { hits(d, xc, x1); under(x1, 'one bar', 'end'); now = { beats: 4, x0: xc, x1, y0, y1 }; }
        else if (d.cents) { const t = Math.max(10, ...d.cents.map(Math.abs)), my = (y0 + y1) / 2; line(xc, my, x1, my, 'fx-was'); put(path(d.cents.map((v, i) => [xc + (x1 - xc) * i / (d.cents.length - 1), my - v / t * H / 2])), 'fx-line'); under(x1, 'pitch ±' + Math.max(1, Math.round(Math.max(...d.cents.map(Math.abs)))) + ' cents', 'end'); }
        else { const t = Math.max(1, ...d.after.map(Math.abs)); wave(d.before, d.after, xc, x1, 1 / t); under(x1, 'a tone', 'end'); } }
      break;
    }
    case 'cycle': {
      const n = d.left.length, top = Math.max(1.05, ...d.left, ...d.right), two = d.left.some((v, i) => Math.abs(v - d.right[i]) > 0.04), at = i => x0 + W * (i + 0.5) / n, len = d.beats || d.secs, step = d.beats ? (d.beats > 4 ? 4 : d.beats >= 2 ? 1 : d.beats / 4) : 0.5;
      for (let b = 0; b <= len + 1e-6; b += step) { const x = x0 + W * b / len; line(x, y0, x, y1, 'fx-grid'); if (b && b < len - 1e-6 && !(two && x > x1 - 100)) under(x, d.beats ? (d.beats > 4 ? 'bar ' + (b / 4 + 1) : d.beats >= 2 ? String(b + 1) : '') : secsText(b), 'middle'); }
      line(x0, up(1 / top), x1, up(1 / top), 'fx-was');
      if (two) { put(path(d.right.map((v, i) => [at(i), up(v / top)])), 'fx-thin'); under(x1, 'left thick, right thin', 'end'); }
      else put('M' + f1(x0) + ' ' + f1(y1) + d.left.map((v, i) => 'L' + f1(at(i)) + ' ' + f1(up(v / top))).join('') + 'L' + f1(x1) + ' ' + f1(y1) + 'Z', 'fx-fill');
      put(path(d.left.map((v, i) => [at(i), up(v / top)])), 'fx-line'); if (d.beats) now = { beats: d.beats, x0, x1, y0, y1 }; break;
    }
    case 'drift': {
      const n = d.cents.length, most = Math.max(...d.cents.map(Math.abs)), t = Math.max(10, most), my = (y0 + y1) / 2, at = i => x0 + W * i / (n - 1); for (let s = 0.5; s < d.secs; s += 0.5) { line(x0 + W * s / d.secs, y0, x0 + W * s / d.secs, y1, 'fx-grid'); if (s % 1 === 0) under(x0 + W * s / d.secs, secsText(s), 'middle'); }
      line(x0, my, x1, my, 'fx-was'); let dd = '', on = false; d.cents.forEach((v, i) => { const heard = d.level[i] > 0.3; if (heard) dd += (on ? 'L' : 'M') + f1(at(i)) + ' ' + f1(my - v / t * H / 2); on = heard; }); put(dd, 'fx-line'); say(x1, y0 + 8, 'pitch ±' + Math.max(1, Math.round(most)) + ' cents', 'end'); break;
    }
    case 'pitch': {
      const vs = d.voices, far = clamp(Math.ceil(Math.max(12, ...vs.map(v => Math.abs(v.semi))) / 12) * 12, 12, 48), at = s => x0 + W * (clamp(s, -far, far) + far) / (2 * far), top = Math.max(0.5, ...vs.map(v => v.level));
      for (let s = -far; s <= far; s += far > 24 ? 12 : 6) { line(at(s), y0, at(s), y1, 'fx-grid'); if (!(s % 12)) under(at(s), s ? (s > 0 ? '+' : '') + s : '0', s === -far ? '' : s === far ? 'end' : 'middle'); }
      line(x0, y1, x1, y1, 'fx-axis'); line(at(0), y1, at(0), up(1 / Math.max(1, top)), 'fx-was fx-dry');
      vs.forEach((v, i) => { const x = at(v.semi), y = up(v.level / Math.max(1, top)); line(x, y1, x, y, 'fx-stem'); if (i < 2) say(x + (v.semi > far * 0.6 ? -4 : 4), Math.max(y0 + 8, y + 4), Math.abs(v.semi) < 1 && Math.abs(v.hz - 440) > 0.4 ? (v.hz > 440 ? '+' : '') + f1(v.hz - 440) + ' Hz' : (v.semi > 0 ? '+' : '') + f1(v.semi), v.semi > far * 0.6 ? 'end' : ''); }); break;
    }
    case 'snap': {
      const n = d.x.length, at = v => x0 + W * v / 12, y = v => up((v + 1) / 14); for (let i = 0; i < n; ++i) if (d.y[i] === d.x[i]) line(x0, y(d.x[i]), x1, y(d.x[i]), 'fx-grid'); line(at(0), y(0), at(12), y(12), 'fx-was');
      let dd = ''; for (let i = 0; i < n; ++i) dd += (i ? 'L' : 'M') + f1(at(Math.max(0, i - 0.5))) + ' ' + f1(y(d.y[i])) + 'L' + f1(at(Math.min(12, i + 0.5))) + ' ' + f1(y(d.y[i])); put(dd, 'fx-line'); under(x0, 'note in'); say(x0, y0 + 8, 'note out'); break;
    }
    case 'field': {
      const n = d.hz.length, mid = (x0 + x1) / 2, y = i => y1 - H * (n > 1 ? i / (n - 1) : 0.5), half = i => Math.max(0.012, d.width[i]) * W / 2, off = i => d.pan[i] * W / 2; line(mid, y0, mid, y1, 'fx-was');
      const L = d.hz.map((_, i) => [clamp(mid + off(i) - half(i), x0, x1), y(i)]), R = d.hz.map((_, i) => [clamp(mid + off(i) + half(i), x0, x1), y(i)]); put(path(L.concat(R.slice().reverse())) + 'Z', 'fx-fill fx-edge'); under(x0, 'left'); under(x1, 'right', 'end'); under(mid, 'lows', 'middle'); say(mid + 4, y0 + 8, 'highs'); break;
    }
    case 'hits': { hits(d, x0, x1); if (d.bars === 1) for (let b = 0; b < 4; ++b) under(x0 + W * b / 4 + 1, String(b + 1)); else for (let b = 0; b < d.bars; ++b) under(x0 + W * b / d.bars + 1, 'bar ' + (b + 1)); now = { beats: 4 * d.bars, x0, x1, y0, y1 }; break; }
    default: say(w / 2, h / 2 + 3, 'Nothing to draw at these settings', 'middle');
  }
  return { html: out.join(''), now, x0, x1: right, y0, y1 };
}

// ================================================================== a unit: reading it, and which two of its settings the handle turns
/** by what they are called; the machine's own handles where it has them */
const WAYS = {
  taps: [['TIME', 'DELAY'], ['FEEDBACK', 'DECAY', 'REGEN']], decay: [['SIZE', 'DECAY', 'LENGTH', 'GATE TIME', 'TIME'], ['DAMPING', 'SHIMMER', 'DRIP', 'EARLY', 'SWELL', 'HIGH CUT', 'HIGH']],
  cycle: [['RATE', 'SPEED', 'EVERY'], ['DEPTH', 'DRIVE']], response: [['CUTOFF', 'POSITION', 'VOWEL', 'FREQ', 'RATE', 'TONE', 'NOTE', 'FORMANT'], ['RESONANCE', 'Q', 'DEPTH', 'AMOUNT', 'FEEDBACK', 'DRIVE', 'RELEASE']],
  level: [['THRESHOLD', 'INPUT'], ['RATIO', 'CEILING', 'RANGE']], transfer: [['DRIVE', 'GAIN', 'SUSTAIN'], ['BITE', 'TONE', 'BITS', 'WOW', 'TREBLE']], drift: [['TRACKING', 'WEAR', 'RATE'], ['DROPOUTS', 'WARP', 'DEPTH']],
  pitch: [['INTERVAL', 'SHIFT', 'FREQ'], ['DETUNE', 'FEEDBACK', 'DRIFT']], snap: [['KEY'], ['AMOUNT']], field: [['WIDTH', 'SPREAD'], ['DEPTH', 'TIME', 'TONE']], hits: [['ATTACK', 'SLICE', 'POSITION', 'CROWD'], ['SUSTAIN', 'CHANCE', 'SIZE']],
};
function waysOf(u, defs) {
  const n = Math.min(u.type === 'USER' ? 16 : 7, defs.length), named = names => { for (const nm of names) for (let i = 0; i < n; ++i) { const l = String(defs[i].label || '').toUpperCase(); if (l === nm) return i; } for (const nm of names) for (let i = 0; i < n; ++i) if (String(defs[i].label || '').toUpperCase().includes(nm)) return i; return -1; };
  let x = -1, y = -1; const line = u.type === 'USER' ? u.handles : ((M().FX_PICTURE || {})[u.type] || '').split(' ').slice(1).join(' ');
  if (line && (u.type === 'USER' || kindOf(u) === String((M().FX_PICTURE || {})[u.type]).split(' ')[0] || !WAYS[kindOf(u)])) { const w = line.split(' '); for (let i = 0; i + 1 < w.length; i += 2) { const id = w[i].split('|').pop() === 'sync' && u.p[3] >= 1 ? 'sync' : w[i].split('|')[0], k = defs.findIndex(q => String(q.id).toLowerCase() === id.toLowerCase() || String(q.label).toLowerCase() === id.toLowerCase()); if (k < 0) continue; if (w[i + 1] === 'up') y = k; else if (x < 0 && w[i + 1] !== 'shade') x = k; } }
  const by = WAYS[kindOf(u)] || WAYS.hits; if (x < 0) x = named(by[0]); if (y < 0) y = named(by[1]);
  if (x < 0) x = y === 0 ? 1 : 0; if (y < 0 || y === x) y = [0, 1, 2].find(i => i !== x); return { xi: Math.min(x, Math.max(0, n - 1)), yi: Math.min(y, Math.max(0, n - 1)) };
}
/** a setting's value as a person reads it: its list's word, its real unit (M.FX_CUBE's scales), else the number */
function inUnits(u, def, v) {
  if (def.list) { const t = String(def.list[Math.round(v)] ?? v); return u.bpm ? M().heldTime(u.type, t, u.bpm, u.p) : t; }
  const q = scaleOf(u, def); if (!q) return String(Math.round(v));
  const r = q.at(v), t = Math.abs(r) >= 100 ? Math.round(r) : Math.round(r * 10) / 10; return q.unit === 'Hz' && r >= 1000 ? f1(r / 1000) + ' kHz' : t + (q.unit === ':1' ? ':1' : q.unit === 'x' ? '×' : ' ' + q.unit);
}
function scaleOf(u, def) { const line = ((M().FX_CUBE || {})[u.type] || []).find(q => q.split(' ')[0] === def.id), w = line && line.split(' '); if (!w || w.length < 6) return null; const a = +w[3], b = +w[4], exp = w[2] === 'exp'; return { unit: w[5], a, b, exp, at: v => (exp ? a * Math.pow(b / a, v / 100) : a + (b - a) * v / 100) }; }

/** the scales across, where they are real ones */ const AXES = { response: { unit: 'Hz', lo: 20, hi: 20000, log: true }, level: { unit: 'dB', lo: -60, hi: 0 } };
const span = w => Math.max(1e-4, w.max - w.min);
/** a setting's place across the drawing, and the setting at a place */
const placeX = t => { if (!t.on) return clamp((t.x.v - t.x.min) / span(t.x), 0, 1); const { q, axis: a } = t.on, v = q.at(t.x.v); return clamp(a.log ? Math.log(v / a.lo) / Math.log(a.hi / a.lo) : (v - a.lo) / (a.hi - a.lo), 0, 1); };
const valueX = (t, f) => { if (!t.on) return t.x.min + f * span(t.x); const { q, axis: a } = t.on, v = a.log ? a.lo * Math.pow(a.hi / a.lo, f) : a.lo + f * (a.hi - a.lo); return clamp(q.exp ? 100 * Math.log(v / q.a) / Math.log(q.b / q.a) : 100 * (v - q.a) / (q.b - q.a), 0, 100); };

/** how many beats one round of a dip takes: by the note its EVERY stands on */
function turnOf(prog, p, s) {
  const Q = root.S88FxShapes, sheet = Q && root.S88Effect && root.S88Effect.sheet(prog);
  return sheet ? Q.dip(sheet, p || [], Number(s.bpm) || 120).beats : 1;
}
/** the effect as it is in the song now, and the two ways of its handle */
function read(o) {
  const s = o.song(), x = o.get(), m = M(), type = String((x && x.type) || 'OFF'); if (!x || type === 'OFF') return null;
  const u = { type, mode: x.mode | 0, mix: x.mix == null ? 100 : Number(x.mix), bpm: Number(s.bpm) || 120, key: s.key || 0, scale: s.scale || 'MAJOR' };
  if (type === 'USER') { const prog = (s.micro || [])[x.prog == null ? -1 : x.prog]; if (!prog) return null; u.micro = prog; const t = String(prog.spl || ''), k = /^\s*picture\s+(\w+)/m.exec(t); u.picture = k ? { dip: 'cycle', loudness: 'level' }[k[1]] || k[1] : null; if (k && k[1] === 'dip') u.turn = turnOf(prog, x.p, s); u.handles = [...t.matchAll(/^\s*handle\s+(\w+)\s+(\w+)/gm)].map(q => q[1] + ' ' + q[2]).join(' '); }
  const defs = root.S88D.insertParams(x, s);
  u.p = Array.isArray(x.p) ? x.p.map(Number) : [50, 50, 50, 50]; while (u.p.length < Math.max(4, defs.length)) u.p.push(defs[u.p.length] ? defs[u.p.length].def ?? 50 : 50);
  const sync = (m.FX_SYNC || {})[type]; if (sync === 'ECHO' && x.sync === 0) u.sync = 0; if (sync === 'RATE' && x.sync === 1) { u.sync = 1; u.div = x.div == null ? 2 : Math.round(x.div); } if (x.steps != null) u.steps = x.steps; if (x.fir) u.fir = x.fir; if (x.rows) u.rows = x.rows; if (x.ir) u.ir = x.ir;
  const { xi, yi } = waysOf(u, defs), divs = sync === 'RATE' && u.sync ? m.RATE_SYNC : null;
  const way = k => { const q = defs[k] || { label: 'P' + (k + 1) }; return { k, def: q, name: String(q.label), min: q.min || 0, max: q.max == null ? 100 : q.max, v: u.p[k], start: q.def == null ? 50 : q.def, list: q.list || null }; };
  const x1 = way(xi), y1 = way(yi); if (divs && xi === 0) Object.assign(x1, { k: 'div', name: 'TIME', def: { list: divs }, min: 0, max: divs.length - 1, v: clamp(u.div, 0, divs.length - 1), start: 2, list: divs });
  const axis = AXES[kindOf(u)], unit = axis && !x1.list ? scaleOf(u, x1.def) : null; // (a frequency or a level stands where it is on the drawing)
  return { u, x: x1, y: y1, on: unit && unit.unit === axis.unit ? { q: unit, axis } : null };
}

// ================================================================== on the page
const still = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const beatNow = () => { const m = M(), tr = m.transport; return tr && tr.playing && !still.matches ? (typeof m.heardSteps === 'function' ? m.heardSteps() : tr.posSteps || 0) / 4 : -1; };
/** ms: a picture that was made and has not come onto the page by then never will. The page often makes a card and keeps the one that is there */
const COMES = 4000;
let drags = 0, looking = 0;
let off = /** @type {(() => void) | null} */ (null);
const watch = () => { const quick = look(); if (!looking) { off?.(); off = null; } return quick; };
/** while there are pictures: with the page's clock (ui/kit/frames.js), each frame while it plays or something is dragged; where there is none, by its own */
function look() {
  looking = 0;
  const now = root.performance.now();
  for (const v of views) {
    if (v.el.isConnected) { v.seen = true; v.show(); }
    else if (v.seen || now - (v.since ??= now) > COMES) v.end();
  }
  if (!views.size) { next(); return; } const quick = root.S88Plain.dragging || beatNow() >= 0;
  if (root.S88Frames) { looking = 1; off ??= root.S88Frames.each(watch); return quick; }
  looking = quick ? root.requestAnimationFrame(look) : root.setTimeout(look, 100);
}
/** @type {Map<string, {effect: string, data: any}>} the picture each place showed last */ const shown = new Map();
/** @type {Map<string, number[]>} how large each place was: made again, it is drawn at once and not when it has been measured */ const sizes = new Map();
/** A picture stays until the next is measured, though the page makes its card again, and a drag that is ahead of the
 *  measuring sees the places it has just passed. Only another effect's picture is taken away at once. */
function memory(id) {
  const passing = new Set();
  let effect = '';
  const put = data => {
    shown.delete(id);
    shown.set(id, { effect, data });
    if (shown.size > 100) shown.delete(shown.keys().next().value);
  };
  return {
    /** what to draw: exact is what these settings measured, or null and it is on its way */
    see(now, key, exact) {
      if (now !== effect) { effect = now; passing.clear(); }
      if (exact) { passing.clear(); put(exact); return exact; }
      passing.add(key);
      const had = shown.get(id);
      return had && had.effect === effect ? had.data : null;
    },
    /** a place the drag went past has been measured: is it this one's */
    passed(key, data) {
      if (!passing.delete(key)) return false;
      put(data);
      return true;
    },
  };
}
function view(o) {
  const { h } = root.S88Plain, nice = o.nice || (s => s), art = h('div', { class: 'fxp-art', 'aria-hidden': 'true' }), out = h('output'), dot = h('u', { role: 'slider', tabindex: 0, 'data-k': 'pic.' + o.id }), el = h('div', { class: 'fxp', style: { '--c': o.color || '#4d5358' } }, art, dot, out);
  let w = 0, ht = 0, g = null, drawn = null, t = null, text = '', nowAt = null, held = null;
  const named = q => { const s = nice(q.name); return s + ' ' + (q.list ? nice(inUnits(t.u, q.def, q.v)) : inUnits(t.u, q.def, q.v)); };
  let visible = true; // (until it is told that it is not: a new picture is never blank for a moment)
  const io = root.IntersectionObserver && new root.IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) show(); else me.key = '';
  }, { rootMargin: '200px' }); // (drawn a little before it comes into view)
  const lately = memory(o.id);
  // (one that has left the page has no say in what its place shows)
  function passed(key, data) { if ((!me.seen || el.isConnected) && lately.passed(key, data)) show(); }
  const me = { el, key: '', seen: false, show, passed, end() { io?.disconnect(); ro.disconnect(); views.delete(me); } };
  io?.observe(el);
  const ro = new ResizeObserver(() => { const a = el.clientWidth, b = el.clientHeight; if (a !== w || b !== ht) { w = a; ht = b; if (a && b) sizes.set(o.id, [a, b]); drawn = null; show(); } });
  function place() {
    const x = g.x0 + placeX(t) * (g.x1 - g.x0), y = g.y1 - clamp((t.y.v - t.y.min) / span(t.y), 0, 1) * (g.y1 - g.y0);
    dot.style.left = f1(clamp(x, 12, w - 12)) + 'px'; dot.style.top = f1(clamp(y, 12, ht - 12)) + 'px'; el.toggleAttribute('data-low', y < 44);
    // (the two settings it stands for, for what is dropped on it)
    dot.dataset.song = o.id + '.p.' + t.x.k; dot.dataset.songY = o.id + '.p.' + t.y.k;
    const n = named(t.x) + ', ' + named(t.y); if (n === text) return; text = n; out.textContent = n;
    for (const [k, v] of Object.entries({ 'aria-label': nice(t.u.type) + ': ' + nice(t.x.name) + ' across, ' + nice(t.y.name) + ' up', 'aria-valuemin': t.x.min, 'aria-valuemax': t.x.max, 'aria-valuenow': t.x.v, 'aria-valuetext': n })) dot.setAttribute(k, String(v));
  }
  function show() {
    if (!visible || doc.hidden) { me.key = ''; return; }
    const r = read(o); if (!r) { me.key = ''; return; } t = r; const key = keyOf(r.u); me.key = key; if (w < 20 || ht < 20) return;
    const effect = JSON.stringify([r.u.type, r.u.micro ? [r.u.micro.name, r.u.micro.spl] : 0]);
    const d = lately.see(effect, key, dataFor(r.u, key));
    if (!d && g) { drawn = g = null; art.replaceChildren(); }
    if (d && d !== drawn) { drawn = d; g = draw(d, w, ht); art.innerHTML = `<svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}"><g class="fx-art">${g.html}</g><g class="fx-now"></g></svg>`; nowAt = null; el.dataset.kind = d.kind; }
    el.toggleAttribute('data-wait', !g); el.toggleAttribute('data-old', !!g && d !== kept.get(key) && d !== known(r.u)); if (!g) return; place(); beat();
  }
  /** where the song is, on a picture that goes round with it */
  function beat() {
    const n = g.now, b = n ? beatNow() : -1, box = art.querySelector('.fx-now'); if (b < 0) { if (nowAt != null) { nowAt = null; box.textContent = ''; el.classList.remove('live'); } return; }
    const f = (b % n.beats) / n.beats; if (!box.firstChild) { box.innerHTML = n.lines ? '<path class="fx-line"/>' : `<path class="fx-mark" d="M0 ${f1(n.y0)}V${f1(n.y1)}"/>`; el.classList.toggle('live', !!n.lines); }
    const at = n.lines ? Math.floor(f * n.lines.length) % n.lines.length : Math.round(n.x0 + f * (n.x1 - n.x0)); if (at === nowAt) return; nowAt = at; if (n.lines) box.firstChild.setAttribute('d', n.lines[at]); else box.firstChild.setAttribute('transform', 'translate(' + at + ')');
  }
  /** both settings to a place, and their knobs with them */
  function put(x, y, merge) {
    for (const [q, n] of [[t.x, x], [t.y, y]]) { const v = clamp(Math.round(n), q.min, q.max); if (v === q.v) continue; q.v = v; o.put(q.k, v, merge, t.u.type + ' PICTURE'); const id = o.knob && o.knob(q.k); if (id) for (const e of ((o.near && el.closest('.tile')) || doc).querySelectorAll(`[data-k="${CSS.escape(id)}"]`)) if (e.sees) e.sees(v, !!held); }
    show();
  }
  const once = (x, y, word) => { if (!t) return; put(x, y, word); if (o.done) o.done(); };
  root.S88Hold.over(dot, ev => {
    if (ev.button || !t || !g || held) return; ev.preventDefault(); ev.stopPropagation(); dot.focus({ preventScroll: true }); dot.setPointerCapture(ev.pointerId); root.S88Plain.dragging = true; el.dataset.held = '';
    // (the page may be drawn larger or smaller than it is: the hand's way is measured in the picture's own size)
    const r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1; held = { width: g.x1 - g.x0, height: g.y1 - g.y0, id: ev.pointerId, merge: 'picture' + performance.now() + '.' + (++drags), x: ev.clientX, y: ev.clientY, vx: t.x.v, fx: placeX(t), fy: (t.y.v - t.y.min) / span(t.y), z };
    const move = q => { if (q.pointerId !== held.id) return; const slow = q.shiftKey ? 0.1 : 1, fx = clamp(held.fx + (q.clientX - held.x) / held.z / Math.max(1, held.width) * slow, 0, 1), fy = clamp(held.fy - (q.clientY - held.y) / held.z / Math.max(1, held.height) * slow, 0, 1); put(q.clientX === held.x ? held.vx : valueX(t, fx), t.y.min + fy * span(t.y), held.merge); };
    const end = q => { if (q.pointerId !== held.id) return; dot.removeEventListener('pointermove', move); dot.removeEventListener('pointerup', end); dot.removeEventListener('pointercancel', end); held = null; delete el.dataset.held; root.S88Plain.dragging = false; if (o.done) o.done(); };
    dot.addEventListener('pointermove', move); dot.addEventListener('pointerup', end); dot.addEventListener('pointercancel', end);
  });
  dot.addEventListener('dblclick', ev => { ev.stopPropagation(); if (t) once(t.x.start, t.y.start, 'picture' + (++drags) + 'back'); });
  dot.addEventListener('keydown', ev => { // (across and up by a twentieth, with Shift by one; Home puts both back)
    if (ev.metaKey || ev.ctrlKey || ev.altKey || !t || !/^(Arrow|Home$)/.test(ev.key)) return; ev.preventDefault(); ev.stopPropagation(); if (ev.key === 'Home') return once(t.x.start, t.y.start, 'picturekeys.' + o.id);
    const by = q => (q.list || ev.shiftKey ? 1 : Math.max(1, Math.round(span(q) / 20))), dx = { ArrowRight: 1, ArrowLeft: -1 }[ev.key] || 0, dy = { ArrowUp: 1, ArrowDown: -1 }[ev.key] || 0; once(t.x.v + dx * by(t.x), t.y.v + dy * by(t.y), 'picturekeys.' + o.id); });
  el.close = me.end;
  views.add(me);
  if (sizes.has(o.id)) { [w, ht] = sizes.get(o.id); show(); }
  ro.observe(el);
  if (!start) ready().then(() => { if (views.has(me)) show(); });
  if (!looking) looking = root.setTimeout(look, 0); else root.S88Frames?.stir();
  return el;
}

/** another's picture, drawn by them (ui/kit/fx-shapes.js): show() is called as often as these are. see(u) is what the
 *  test of a unit gave, or null and it is on its way. o: { el, show(), end() } */
function track(o) {
  /** @type {any} */ const me = { el: o.el, key: '', seen: false, show: o.show, end() { views.delete(me); o.end(); } };
  views.add(me);
  if (!looking) looking = root.setTimeout(look, 0); else root.S88Frames?.stir();
  const lately = memory(o.id || 'face');
  me.passed = (key, data) => { if (lately.passed(key, data)) o.show(); };
  function see(u) {
    me.key = keyOf(u);
    const effect = JSON.stringify([u.type, u.view, u.micro ? [u.micro.name, u.micro.spl] : 0]);
    const d = lately.see(effect, me.key, dataFor(u, me.key));
    return d && d.kind === u.view ? d : null;
  }
  return { pause() { me.key = ''; }, see, close: () => me.end() };
}

/** the picture alone, in W by H px and without words, as SVG text for an image. o: as for view(), with song() and get(). '' for one that
 *  has none, and while it is still measured. Then changed() is called when it is there */
function image(o, w, h, changed) {
  const r = read(o);
  if (!r) return '';
  const key = keyOf(r.u), d = kept.get(key) || known(r.u);
  if (d) return d.kind === 'none' ? '' : draw(d, w, h, { bare: true }).html || '';
  if ([...views].some(v => v.waits && v.key === key)) return '';
  const me = { key, waits: true, el: { isConnected: true }, show() { views.delete(me); changed(); } };
  views.add(me);
  dataFor(r.u, key);
  if (!start) ready().then(() => { if (views.has(me) && known(r.u)) me.show(); });
  return '';
}
root.S88FxPictures = { image, track, view, draw, ready, kindOf, snapped };
})(typeof window !== 'undefined' ? window : globalThis);
