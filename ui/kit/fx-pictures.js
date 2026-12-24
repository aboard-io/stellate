// The picture on an effect in the Studio: what it does to sound, measured by playing a test through it in the engine
// (ui/kit/fx-measure.js, in a Worker of its own, never the one that plays), and drawn here.
//   S88FxPictures.host({...})             the Studio: its song, how to change it, where the song is (ui/spl-ui.js calls it once)
//   S88FxPictures.tick(now)               each frame: draws what changed and is on screen, moves what moves
//   S88FxPictures.paint(svg, unit)        one picture of a unit {type, p, mode, ...}, anywhere (the component library)
//   S88FxPictures.small(type, w, h)       a type at the settings it starts with, SVG text, for a list ('' until ready())
//   S88FxPictures.menu(items)             effects as a menu: a shelf a family, each with its icon and small picture (dress: a row of it)
// p_fx_vis in ui-prim.spl makes the element, svg[data-fx-vis="ins:TRACK:SLOT"] ("send:N", "padins:TRACK:PAD", "bus:N:SLOT").
// Dragging the picture turns two settings, across and up; the arrow keys do too. A picture costs the page a message and a
// drawing (under a millisecond); the measuring is the Worker's. The Worker starts at the first effect that is not as
// it came, and stops when it has had nothing to do for a while.
(function (root) {
'use strict';
const doc = root.document, X = root.S88FxMeasure, NS = 'http://www.w3.org/2000/svg';
const HERE = doc && doc.currentScript && /\/kit\/[^/]*$/.test(doc.currentScript.src) ? doc.currentScript.src.replace(/[^/]*$/, '') : 'kit/'; // (joined with others in a build, it is not in kit/)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const M = () => root.S88 || {};
let soon = true, woken = 0;
/** something came (a measurement, a picture into view): drawn at the next frame, though the Studio is still */
function wake() { soon = true; if (!woken && doc) woken = root.requestAnimationFrame(() => { woken = 0; tick(performance.now()); }); }
const kindOf = u => (u.type === 'AUTO-TALENT' ? 'snap' : X.kindOf(u));
const stats = { drawn: 0, drawMs: 0, measured: 0, measureMs: 0, ticks: 0, tickMs: 0, most: 0 };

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
  const d = start && start[u.type], t = d && !u.send && (M().INSERT_TYPES || []).find(q => q.name === u.type);
  if (!t || (u.mode | 0) || (u.mix != null && u.mix < 100 && d.kind !== 'decay') || (u.steps != null && u.steps !== 0xffff) || (u.bpm !== 120 && !ALIKE.includes(d.kind))) return null;
  return t.params.every((q, i) => Number(u.p[i]) === q.def) ? d : null;
}

// ================================================================== the measuring
/** @type {Map<string, any>} the last 300 pictures */ const kept = new Map();
/** @type {Map<string, {job: any, who: Set<any>}>} */ const want = new Map();
let worker = null, busy = null, idle = 0, nextId = 1, lost = false;
const keyOf = u => JSON.stringify([u.type, u.p, u.mode | 0, u.mix == null ? 100 : Math.round(u.mix), u.send ? [u.sync ? 1 : 0, u.div] : 0, u.type === 'TRANCE GATE' ? u.steps : 0, u.fir || 0, u.ir || 0, u.micro ? [u.micro.name, u.micro.spl, u.micro.code && u.micro.code.length, u.picture] : 0, u.bpm, u.type === 'RESONATOR' || u.type === 'HARMONIZER' || u.type === 'RING MOD' ? [u.key, u.scale] : 0]);
function hire() {
  if (worker || lost) return worker;
  if (typeof Worker === 'undefined' || root.__JUCE__) { lost = true; return null; } // (the plugin has no engine for the page)
  try { worker = new Worker(HERE + 'fx-measure.js'); } catch (e) { lost = true; return null; }
  worker.onmessage = ev => { const d = ev.data, b = busy; busy = null; if (!b || d.id !== b.id) return next(); if (d.error) { console.warn('picture ' + b.job.type, d.error); keep(b.key, { kind: 'none' }); } else { stats.measured++; stats.measureMs += d.ms; keep(b.key, d.data); } next(); };
  worker.onerror = e => { console.warn('pictures', e.message); worker = null; busy = null; lost = true; for (const key of want.keys()) keep(key, { kind: 'none' }); want.clear(); };
  return worker;
}
function keep(key, data) { kept.delete(key); kept.set(key, data); if (kept.size > 300) kept.delete(kept.keys().next().value); wake(); }
function next() {
  clearTimeout(idle);
  if (busy) return;
  // (what an element no longer wants, a drag gone past, is not measured; the one asked last comes first)
  for (const [key, w] of want) { for (const el of w.who) if (el._fxKey !== key || !(el.isConnected || el._fxOwn)) w.who.delete(el); if (!w.who.size) want.delete(key); }
  const key = [...want.keys()].pop();
  if (!key) { idle = setTimeout(() => { if (worker && !busy) { worker.terminate(); worker = null; } }, 60000); return; }
  const w = want.get(key); want.delete(key);
  if (!hire()) { fallback(w.job).then(d => { keep(key, d); next(); }); return; }
  busy = { id: nextId++, key, job: w.job }; worker.postMessage({ id: busy.id, job: w.job });
}
/** @returns the picture's data, or null and it is on its way */
function dataFor(u, el) {
  const now = known(u); if (now) return now;
  const key = el._fxKey, had = kept.get(key); if (had) return had;
  if (busy && busy.key === key) return null;
  const w = want.get(key); if (w) w.who.add(el); else want.set(key, { job: u, who: new Set([el]) });
  if (!start) { ready().then(wake); }
  next(); return null;
}

// Where there is no engine to ask (the plugin): the machine's own test (S88Effect.probe) on an SPL effect, and on an insert
// that has a port to the DSP's microcode. The others show the settings they start with, or nothing.
let probeWait = null;
const script = src => new Promise((ok, no) => { const s = doc.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); doc.head.append(s); });
const loadProbe = () => probeWait || (probeWait = (async () => { for (const f of ['micro', 'micro-note', 'spl-bands', 'spl-effect', 'spl-mangle', 'micro-ported']) if (!(f === 'micro' && root.S88Micro) && !(f === 'spl-effect' && root.S88Effect)) await script(HERE + '../os/core/' + f + '.js'); })());
async function fallback(u) {
  try {
    const m = M(), line = (m.FX_PICTURE || {})[u.type], kind = u.type === 'USER' ? u.picture : line && line.split(' ')[0];
    if (!kind || u.send || (u.mode | 0)) return { kind: 'none' };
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
  const bare = !!o.bare || h < 44, pad = bare ? 1 : 6, foot = bare ? 0 : 11, x0 = pad, x1 = w - pad, y0 = pad, y1 = h - pad - foot, W = x1 - x0, H = y1 - y0, out = [];
  const line = (a, b, c, e, cls) => out.push(`<path class="${cls}" d="M${f1(a)} ${f1(b)}L${f1(c)} ${f1(e)}"/>`), put = (dd, cls) => out.push(`<path class="${cls}" d="${dd}"/>`);
  const say = (x, y, t, anchor) => { if (!bare) out.push(`<text x="${f1(x)}" y="${f1(y)}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(t)}</text>`); };
  const under = (x, t, anchor) => say(x, h - 5, t, anchor), up = f => y1 - clamp(f, 0, 1) * H;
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
        put(path(d.x.map((v, i) => [Math.max(xa, px(v)), py(d.y[i])])), 'fx-line'); }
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
      if (two) { put(path(d.right.map((v, i) => [at(i), up(v / top)])), 'fx-thin'); under(x1, 'L thick, R thin', 'end'); }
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
      const L = d.hz.map((_, i) => [clamp(mid + off(i) - half(i), x0, x1), y(i)]), R = d.hz.map((_, i) => [clamp(mid + off(i) + half(i), x0, x1), y(i)]); put(path(L.concat(R.slice().reverse())) + 'Z', 'fx-fill fx-edge'); under(x0, 'L'); under(x1, 'R', 'end'); under(mid, 'lows', 'middle'); say(mid + 4, y0 + 8, 'highs'); break;
    }
    case 'hits': { hits(d, x0, x1); if (d.bars === 1) for (let b = 0; b < 4; ++b) under(x0 + W * b / 4 + 1, String(b + 1)); else for (let b = 0; b < d.bars; ++b) under(x0 + W * b / d.bars + 1, 'bar ' + (b + 1)); now = { beats: 4 * d.bars, x0, x1, y0, y1 }; break; }
    default: say(w / 2, h / 2 + 3, 'No picture for these settings', 'middle');
  }
  return { html: out.join(''), now, x0, x1: right, y0, y1 };
}

// ================================================================== the Studio's units: reading them, changing them
/** @type {any} */ let host = null;
let seen = null, list = [], lookAt = 0, moveAt = 0, drag = null;
const onScreen = new WeakSet();
/** the settings a picture's two ways turn, by what they are called; the machine's own handles where it has them */
const WAYS = {
  taps: [['TIME', 'DELAY'], ['FEEDBACK', 'DECAY', 'REGEN']], decay: [['SIZE', 'DECAY', 'LENGTH', 'GATE TIME', 'TIME'], ['DAMPING', 'SHIMMER', 'DRIP', 'EARLY', 'SWELL', 'HIGH CUT', 'HIGH']],
  cycle: [['RATE', 'SPEED', 'EVERY'], ['DEPTH', 'DRIVE']], response: [['CUTOFF', 'POSITION', 'VOWEL', 'FREQ', 'RATE', 'TONE', 'NOTE', 'FORMANT'], ['RESONANCE', 'Q', 'DEPTH', 'AMOUNT', 'FEEDBACK', 'DRIVE', 'RELEASE']],
  level: [['THRESHOLD', 'INPUT'], ['RATIO', 'CEILING', 'RANGE']], transfer: [['DRIVE', 'GAIN', 'SUSTAIN'], ['BITE', 'TONE', 'BITS', 'WOW', 'TREBLE']], drift: [['TRACKING', 'WEAR', 'RATE'], ['DROPOUTS', 'WARP', 'DEPTH']],
  pitch: [['INTERVAL', 'SHIFT', 'FREQ'], ['DETUNE', 'FEEDBACK', 'DRIFT']], snap: [['KEY'], ['AMOUNT']], field: [['WIDTH', 'SPREAD'], ['DEPTH', 'TIME', 'TONE']], hits: [['ATTACK', 'SLICE', 'POSITION', 'CROWD'], ['SUSTAIN', 'CHANCE', 'SIZE']],
};
function waysOf(u, defs) {
  const n = Math.min(u.type === 'USER' ? 16 : 7, defs.length), named = names => { for (const nm of names) for (let i = 0; i < n; ++i) { const l = String(defs[i].label || '').toUpperCase(); if (l === nm) return i; } for (const nm of names) for (let i = 0; i < n; ++i) if (String(defs[i].label || '').toUpperCase().includes(nm)) return i; return -1; };
  let x = -1, y = -1; const line = u.type === 'USER' ? u.handles : ((M().FX_PICTURE || {})[u.type] || '').split(' ').slice(1).join(' ');
  if (line && !u.send && (u.type === 'USER' || kindOf(u) === String((M().FX_PICTURE || {})[u.type]).split(' ')[0] || !WAYS[kindOf(u)])) { const w = line.split(' '); for (let i = 0; i + 1 < w.length; i += 2) { const id = w[i].split('|').pop() === 'sync' && u.p[3] >= 1 ? 'sync' : w[i].split('|')[0], k = defs.findIndex(q => String(q.id).toLowerCase() === id.toLowerCase() || String(q.label).toLowerCase() === id.toLowerCase()); if (k < 0) continue; if (w[i + 1] === 'up') y = k; else if (x < 0 && w[i + 1] !== 'shade') x = k; } }
  const by = WAYS[kindOf(u)] || WAYS.hits; if (x < 0) x = named(by[0]); if (y < 0) y = named(by[1]);
  if (x < 0) x = y === 0 ? 1 : 0; if (y < 0 || y === x) y = [0, 1, 2].find(i => i !== x); return { xi: Math.min(x, Math.max(0, n - 1)), yi: Math.min(y, Math.max(0, n - 1)) };
}
/** a setting's value as a person reads it: its list's word, its real unit (M.FX_CUBE's scales), else the number */
function inUnits(u, def, v) {
  if (def.list) return String(def.list[Math.round(v)] == null ? v : def.list[Math.round(v)]);
  const q = scaleOf(u, def); if (!q) return String(Math.round(v));
  const r = q.at(v), t = Math.abs(r) >= 100 ? Math.round(r) : Math.round(r * 10) / 10; return q.unit === 'Hz' && r >= 1000 ? f1(r / 1000) + ' kHz' : t + (q.unit === ':1' ? ':1' : q.unit === 'x' ? '×' : ' ' + q.unit);
}
function scaleOf(u, def) { const line = ((M().FX_CUBE || {})[u.type] || []).find(q => q.split(' ')[0] === def.id), w = line && line.split(' '); if (!w || w.length < 6) return null; const a = +w[3], b = +w[4], exp = w[2] === 'exp'; return { unit: w[5], a, b, exp, at: v => (exp ? a * Math.pow(b / a, v / 100) : a + (b - a) * v / 100) }; }

/** what data-fx-vis names: its settings, which two the picture turns, and how to write them back */
function target(visId) {
  const s = host && host.song(); if (!s || !visId) return null;
  const [scope, a, b] = String(visId).split(':'), i = Number(a), j = Number(b) || 0, m = M(); let x = null;
  if (scope === 'ins') x = s.tracks && s.tracks[i] && (s.tracks[i].inserts || [])[j];
  else if (scope === 'send') x = (s.fx || [])[i];
  else if (scope === 'padins') x = (((s.tracks && s.tracks[i] && s.tracks[i].kit || [])[j] || {}).strip || {}).insert;
  else if (scope === 'bus') x = ((s.groups || [])[i] || {}).inserts && s.groups[i].inserts[j];
  const type = String((x && x.type) || 'OFF').toUpperCase(); if (!x || type === 'OFF' || type === 'NO FX') return null;
  const send = scope === 'send', spec = send ? null : host.insertSpec(s, x), labels = (m.FX_PARAMS || {})[type] || [];
  const defs = send ? ((m.FX_PARAM_DEFS || {})[type] || labels.map(l => ({ id: l.toLowerCase().replace(/[^a-z]/g, ''), label: l, min: 0, max: 100, def: 50 }))) : (spec && spec.params) || [];
  const p = Array.isArray(x.p) ? x.p.map(Number) : [50, 50, 50, 50]; while (p.length < Math.max(4, defs.length)) p.push(defs[p.length] ? defs[p.length].def : 50);
  const u = { type, p, mode: x.mode | 0, mix: send ? 100 : x.mix == null ? 100 : Number(x.mix), bpm: Number(s.bpm) || 120, key: s.key || 0, scale: s.scale || 'MAJOR' };
  if (send) { u.send = true; u.sync = !!x.sync; u.div = x.div == null ? 3 : Math.round(x.div); } if (x.steps != null) u.steps = x.steps; if (x.fir) u.fir = x.fir; if (x.ir) u.ir = x.ir;
  if (type === 'USER') { const prog = (s.micro || [])[x.prog == null ? -1 : x.prog]; if (!prog) return null; u.micro = prog; const t = String(prog.spl || ''), k = /^\s*picture\s+(\w+)/m.exec(t); u.picture = k ? k[1] : null; u.handles = [...t.matchAll(/^\s*handle\s+(\w+)\s+(\w+)/gm)].map(q => q[1] + ' ' + q[2]).join(' '); }
  const { xi, yi } = waysOf(u, defs), beat = send && x.sync && (m.FX_SYNC || {})[type], divs = beat && (beat === 'ECHO' ? m.ECHO_SYNC : m.RATE_SYNC);
  const way = k => { const q = defs[k] || { label: 'P' + (k + 1), min: 0, max: 100, def: 50 }; return { k, def: q, name: String(q.label), min: q.min || 0, max: q.max == null ? 100 : q.max, v: p[k], start: q.def == null ? 50 : q.def, list: q.list || null }; };
  const X1 = way(xi), Y1 = way(yi); if (divs && xi === 0) Object.assign(X1, { k: -1, div: true, name: 'DIV', def: { list: divs }, min: 0, max: divs.length - 1, v: clamp(u.div, 0, divs.length - 1), start: 3, list: divs });
  const axis = AXES[kindOf(u)], unit = axis && !X1.list ? scaleOf(u, X1.def) : null; // (a frequency or a level stands where it is on the drawing)
  const t = { visId, scope, i, j, u, x: X1, y: Y1, name: spec && type === 'USER' ? spec.name : type, on: unit && unit.unit === axis.unit ? { q: unit, axis } : null }; return t;
}
/** the scales across, where they are real ones */ const AXES = { response: { unit: 'Hz', lo: 20, hi: 20000, log: true }, level: { unit: 'dB', lo: -60, hi: 0 } };
const span = w => Math.max(1e-4, w.max - w.min);
/** a setting's place across the drawing, and the setting at a place */
const placeX = t => { if (!t.on) return clamp((t.x.v - t.x.min) / span(t.x), 0, 1); const { q, axis: a } = t.on, v = q.at(t.x.v); return clamp(a.log ? Math.log(v / a.lo) / Math.log(a.hi / a.lo) : (v - a.lo) / (a.hi - a.lo), 0, 1); };
const valueX = (t, f) => { if (!t.on) return t.x.min + f * span(t.x); const { q, axis: a } = t.on, v = a.log ? a.lo * Math.pow(a.hi / a.lo, f) : a.lo + f * (a.hi - a.lo); return clamp(q.exp ? 100 * Math.log(v / q.a) / Math.log(q.b / q.a) : 100 * (v - q.a) / (q.b - q.a), 0, 100); };
function put(t, x, y) { t.x.v = clamp(Math.round(x), t.x.min, t.x.max); t.y.v = clamp(Math.round(y), t.y.min, t.y.max); if (t.x.div) t.u.div = t.x.v; else t.u.p[t.x.k] = t.x.v; t.u.p[t.y.k] = t.y.v; }
function write(t, quiet) {
  const s = host.song(), { O, clone } = host, p = t.u.p.slice(); let ops = null;
  if (t.scope === 'ins') { const l = clone(s.tracks[t.i].inserts); if (!l[t.j]) return; l[t.j].p = p; ops = [O.set(['tracks', t.i, 'inserts'], l)]; }
  else if (t.scope === 'send') { ops = [O.set(['fx', t.i, 'p'], p.slice(0, 4))]; if (t.x.div) ops.push(O.set(['fx', t.i, 'sync'], 1), O.set(['fx', t.i, 'div'], t.x.v)); }
  else if (t.scope === 'padins') { const strip = host.padStrip(s.tracks[t.i].kit[t.j].strip); strip.insert = Object.assign({}, strip.insert, { p }); ops = [O.set(['tracks', t.i, 'kit', t.j, 'strip'], strip)]; }
  else if (t.scope === 'bus') { const g = clone(s.groups); if (!g[t.i] || !g[t.i].inserts[t.j]) return; g[t.i].inserts[t.j].p = p; ops = [O.set(['groups'], g)]; }
  if (ops) host.dispatch(ops, { label: t.u.type + ' PICTURE', merge: 'fxg:' + t.visId }, quiet);
}
/** the sliders beside the picture follow it while it is dragged */
function follow(svg, w) {
  const unit = svg.closest('.p-fx-unit'); if (!unit) return;
  for (const sl of unit.querySelectorAll('.p-slider[data-name]')) { if (String(sl.getAttribute('data-name')).toUpperCase() !== w.name.toUpperCase()) continue;
    const pc = clamp((w.v - w.min) / span(w) * 100, 0, 100); sl.setAttribute('aria-valuenow', String(w.v)); sl.setAttribute('data-isl-pct', pc.toFixed(1));
    const fill = sl.querySelector('.isl-fill'), val = sl.querySelector('.isl-val'); if (fill) { if (sl.getAttribute('data-isl-mode') === 'spread') fill.style.left = (50 - pc / 2).toFixed(1) + '%'; fill.style.width = pc.toFixed(1) + '%'; } if (val) val.textContent = w.list ? String(w.list[w.v]) : String(w.v); }
}

// ================================================================== on the page
function render(svg, d, t) {
  const at = performance.now(), w = svg.clientWidth || 200, h = svg.clientHeight || 72; let g = svg._fxDraw;
  if (d && (d !== svg._fxData || w !== svg._fxW || h !== svg._fxH)) { g = draw(d, w, h); svg.innerHTML = `<g class="fx-art">${g.html}</g><g class="fx-now"></g><rect class="fx-handle" width="11" height="11" visibility="hidden"/>`; Object.assign(svg, { _fxDraw: g, _fxData: d, _fxW: w, _fxH: h, _fxNow: null }); stats.drawn++; }
  if (!g) { if (!svg.firstChild) svg.innerHTML = '<g class="fx-art"></g>'; return; }
  const hd = svg.lastChild; if (t && hd && hd.setAttribute) { const x = g.x0 + placeX(t) * (g.x1 - g.x0), y = g.y1 - clamp((t.y.v - t.y.min) / span(t.y), 0, 1) * (g.y1 - g.y0); hd.setAttribute('x', f1(clamp(x, 6, w - 6) - 5.5)); hd.setAttribute('y', f1(clamp(y, 6, h - 6) - 5.5)); hd.removeAttribute('visibility'); }
  stats.drawMs += performance.now() - at;
}
function tellValues(svg, t) {
  const named = w => (w.div ? 'time' : w.name.toLowerCase()), text = [t.x, t.y].map(w => named(w).charAt(0).toUpperCase() + named(w).slice(1) + ' ' + (w.div ? w.list[w.v] : inUnits(t.u, w.def, w.v))).join(', ');
  const ro = svg.parentElement && svg.parentElement.querySelector('.p-fx-readout'); if (ro && ro.textContent !== text) ro.textContent = text; if (svg._fxSaid === text) return; svg._fxSaid = text;
  for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': t.name + ': ' + named(t.x) + ' and ' + named(t.y), 'aria-valuemin': t.x.min, 'aria-valuemax': t.x.max, 'aria-valuenow': t.x.v, 'aria-valuetext': text })) svg.setAttribute(k, String(v));
}
function show(svg) {
  const t = svg._fxDrag || target(svg.getAttribute('data-fx-vis')); if (!t) { if (svg._fxKey !== 'type') { svg._fxKey = 'type'; const ty = svg.getAttribute('data-fx-type'); if (ty && !svg._fxOwn) ready().then(() => { if (start && start[ty]) render(svg, start[ty], null); }); } return; }
  svg._fxT = t; svg._fxKey = keyOf(t.u); tellValues(svg, t); render(svg, dataFor(t.u, svg), t);
}
const beatNow = () => { const m = M(), tr = m.transport; return tr && tr.playing ? (typeof m.heardSteps === 'function' ? m.heardSteps() : tr.posSteps || 0) / 4 : -1; };
function move(svg, beat) {
  const g = svg._fxDraw, box = svg.childNodes[1]; if (!g || !g.now || !box) return;
  if (beat < 0) { if (svg._fxNow != null) { svg._fxNow = null; box.textContent = ''; svg.classList.remove('is-live'); } return; }
  const n = g.now, f = (beat % n.beats) / n.beats;
  if (!box.firstChild) { box.innerHTML = n.lines ? '<path class="fx-line"/>' : `<path class="fx-mark" d="M0 ${f1(n.y0)}V${f1(n.y1)}"/>`; svg.classList.toggle('is-live', !!n.lines); }
  if (n.lines) { const k = Math.floor(f * n.lines.length) % n.lines.length; if (svg._fxNow !== k) box.firstChild.setAttribute('d', n.lines[k]); svg._fxNow = k; }
  else { const x = Math.round(n.x0 + f * (n.x1 - n.x0)); if (svg._fxNow !== x) box.firstChild.setAttribute('transform', 'translate(' + x + ')'); svg._fxNow = x; }
}
/** each frame of the Studio's: the units looked over ten times a second, what moves thirty, and only what is on screen */
function tick(at) {
  const t0 = performance.now(), now = at || t0; let did = false;
  if (now - lookAt > 100 || soon) { lookAt = now; soon = false; did = true; list = [...doc.querySelectorAll('svg.p-fx-svg[data-fx-vis]')];
    if (!seen && typeof IntersectionObserver !== 'undefined') seen = new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target); } wake(); }, { rootMargin: '80px' });
    for (const svg of list) { if (!svg._fxSeen) { svg._fxSeen = true; if (seen) seen.observe(svg); else onScreen.add(svg); } if (onScreen.has(svg)) show(svg); } }
  if (now - moveAt >= 33) { moveAt = now; const beat = root.S88Kit && root.S88Kit.reduced() ? -1 : beatNow(); if (beat >= 0 || move.on) { did = true; for (const svg of list) if (onScreen.has(svg)) move(svg, beat); } move.on = beat >= 0; }
  if (did) { const ms = performance.now() - t0; stats.ticks++; stats.tickMs += ms; stats.most = Math.max(stats.most, ms); }
}

const picOf = ev => (ev.target && ev.target.closest ? ev.target.closest('svg.p-fx-svg[data-fx-vis]') : null);
function bind() {
  const apply = (ev, quiet) => { const { svg, t } = drag, r = svg.getBoundingClientRect(), g = svg._fxDraw || { x0: 6, x1: r.width - 6, y0: 6, y1: r.height - 17 };
    put(t, valueX(t, clamp((ev.clientX - r.left - g.x0) / Math.max(1, g.x1 - g.x0), 0, 1)), t.y.min + clamp((g.y1 - (ev.clientY - r.top)) / Math.max(1, g.y1 - g.y0), 0, 1) * span(t.y)); changed(svg, t, quiet); };
  const changed = (svg, t, quiet) => { t.u.p = t.u.p.slice(); show(svg); follow(svg, t.x); follow(svg, t.y); write(t, quiet); };
  doc.addEventListener('pointerdown', ev => { const svg = picOf(ev); if (!svg || ev.button) return; const t = target(svg.getAttribute('data-fx-vis')); if (!t) return; ev.preventDefault(); ev.stopPropagation(); svg.focus({ preventScroll: true }); svg._fxDrag = t; drag = { svg, t, id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false }; svg.dataset.fxDragging = '1'; });
  root.addEventListener('pointermove', ev => { if (!drag) return; if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 3) { drag.moved = true; try { drag.svg.setPointerCapture(drag.id); } catch (e) { /* gone */ } } if (drag.moved) apply(ev, true); });
  const end = ev => { if (!drag) return; const d = drag; if (d.moved && ev.type === 'pointerup') apply(ev, false); try { d.svg.releasePointerCapture(d.id); } catch (e) { /* not held */ } delete d.svg.dataset.fxDragging; d.svg._fxDrag = null; drag = null; if (d.moved) host.render(); };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  doc.addEventListener('dblclick', ev => { const svg = picOf(ev), t = svg && target(svg.getAttribute('data-fx-vis')); if (!t) return; ev.preventDefault(); ev.stopPropagation(); reset(svg, t); });
  const reset = (svg, t) => { put(t, t.x.start, t.y.start); step(svg, t); }, step = (svg, t) => { svg._fxDrag = t; changed(svg, t, false); svg._fxDrag = null; host.render(); };
  doc.addEventListener('keydown', ev => { // (across and up by a twentieth, Shift by one; Home puts both back)
    if (ev.metaKey || ev.ctrlKey || ev.altKey || !/^(Arrow|Home$)/.test(ev.key)) return; const svg = picOf(ev), t = svg && target(svg.getAttribute('data-fx-vis')); if (!t) return; ev.preventDefault(); ev.stopPropagation();
    if (ev.key === 'Home') return reset(svg, t); const by = w => (w.list || ev.shiftKey ? 1 : Math.max(1, Math.round(span(w) / 20))), dx = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0, dy = ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowDown' ? -1 : 0;
    put(t, t.x.v + dx * by(t.x), t.y.v + dy * by(t.y)); step(svg, t);
  }, true);
}

// ================================================================== elsewhere
/** one picture of a unit, in any svg */
function paint(svg, unit) { const u = Object.assign({ p: [], mode: 0, mix: 100, bpm: 120 }, unit); svg._fxOwn = true; svg._fxKey = keyOf(u); let tries = 100; const go = () => { if (svg._fxKey !== keyOf(u)) return; const d = svg.isConnected && dataFor(u, svg); if (d) render(svg, d, null); else if (--tries) setTimeout(go, 120); }; ready().then(go); }
function small(type, w = 60, h = 22) { const d = type === 'AUTO-TALENT' ? snapped({ p: [0, 0, 5, 100] }) : start && start[type]; return d && d.kind !== 'none' ? `<svg class="fx-small" width="${w}" height="${h}" aria-hidden="true">${draw(d, w, h, { bare: true }).html}</svg>` : ''; }
/** effects as a menu: none, then a shelf a family, each with its icon and small picture; a few effects need no shelves */
function menu(items) {
  const I = root.S88Icons; if (!I) return items; const shelves = new Map(), alone = [], more = [];
  for (const it of items) {
    if (it.children) { more.push(Object.assign(it, { icon: 'fx:USER' })); continue; } if (it.label === 'OFF') { alone.push(Object.assign(it, { icon: 'fx:OFF' })); continue; }
    const e = I.effect(it.label); Object.assign(it, { icon: e.icon, art: small(it.label), colour: e.colour }); if (!shelves.has(e.family)) shelves.set(e.family, []); shelves.get(e.family).push(it); }
  const by = Object.keys(I.FAMILIES).filter(f => shelves.has(f));
  if (items.length <= 20) return alone.concat(...by.map(f => shelves.get(f)), more);
  return alone.concat(by.map(f => { const l = shelves.get(f), on = l.find(x => x.active); return { label: I.FAMILIES[f].word + (on ? ': ' + on.label : ''), icon: l[0].icon, colour: l[0].colour, children: l }; }), more);
}
/** a row of the deep menu: its icon in the family's colour, its picture after its words */
function dress(btn, it) {
  btn.style.setProperty('--u-accent', it.colour); btn.classList.add('is-effect');
  if (it.art) { const a = doc.createElement('span'); a.className = 'fx-menu-art'; a.innerHTML = it.art; btn.append(a); }
}

root.S88FxPictures = { host(h) { if (!host && doc) { host = h; bind(); ready(); if (root.S88Icons) root.S88Icons.ready(); } }, tick, paint, small, menu, dress, draw, target, ready, stats, start: () => start,
  /** for the tests: what a picture on the page was drawn from */ dataOf: svg => svg._fxData || null };
})(typeof window !== 'undefined' ? window : globalThis);
