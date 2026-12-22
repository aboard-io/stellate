// What a document's cell made, drawn (ui/doc-page.js): a song as an arrangement strip with a playhead, notes on a staff or
// a drum grid, steps, a wave, an effect as its signal graph; and the controls a cell puts under itself (SPL's widgets and
// controls libraries), each a picture to drag, with arrow keys. Every one is a plain element. Defines S88DocViews.
(function (root) {
'use strict';
const COLORS = ['#E52521', '#F07C00', '#D4A000', '#00A859', '#0099CC', '#1D5BFF', '#7B2CBF', '#D91E85'];
const PADS = ['KICK', 'SNARE', 'CLAP', 'HAT', 'OPEN', 'TOM', 'RIM', 'BELL'], NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), num = v => +v.toFixed(2);
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const svg = (tag, a, ...kids) => { const x = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k of Object.keys(a || {})) x.setAttribute(k, a[k]); for (const c of kids) x.append(c); return x; };
const pitchName = n => NOTE[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);

// ---------------------------------------------------------------- a song
/** its notes in time: { steps, tracks: [{name, sound, drums, color, notes: [[start, pitch, length, velocity]]}], sections: [{at, name}] } */
function unroll(song) {
  const sections = [], tracks = song.tracks.map((t, i) => ({ i, name: t.name, sound: t.mode === 3 ? '' : (t.patch && t.patch.name) || '', drums: t.mode === 3, color: COLORS[i % 8], notes: [] }));
  let at = 0;
  for (const x of song.sections || []) {
    const sc = (song.scenes || []).find(q => q.id === x.scene) || { pats: [] }, one = x.bars * 16, total = one * (x.repeat || 1); sections.push({ at, name: sc.name || '' });
    song.tracks.forEach((t, i) => {
      const pi = sc.pats ? sc.pats[i] : 0, p = t.patterns[pi == null ? 0 : pi]; if (pi === -1 || !p || !p.notes.length) return;
      for (let r = 0; r < total && tracks[i].notes.length < 20000; r += p.len) for (const n of p.notes) if (n.s < p.len && r + n.s < total) tracks[i].notes.push([at + r + n.s, n.n, Math.min(n.l || 1, total - r - n.s), n.v || 100]);
    });
    at += total;
  }
  return { steps: Math.max(16, at), sections, tracks: tracks.filter(t => t.notes.length) };
}
const hasNotes = song => !!song && unroll(song).tracks.length > 0;

/** the arrangement strip: { el, head(steps) } (head: the playhead, null to take it away) */
function strip(song) {
  const u = unroll(song), box = el('div', 'doc-strip'), n = u.tracks.length, tall = n === 1 ? 120 : n <= 3 ? 64 : 38, heads = [];
  const bars = u.steps / 16, every = [1, 2, 4, 8, 16, 32, 64].find(k => bars / k <= 24) || 128;
  if (bars > 1) { const r = el('div', 'doc-ruler'); r.append(el('span', 'doc-strip-name')); const f = el('div', 'doc-ruler-bars');
    for (let b = 0; b < bars; b += every) { const s = el('span', '', String(b + 1)); s.style.left = b / bars * 100 + '%'; f.append(s); } r.append(f); box.append(r); }
  for (const t of u.tracks) {
    const row = el('div', 'doc-strip-row'), name = el('div', 'doc-strip-name'), at = t.notes.map(x => x[1]), lo = t.drums ? 0 : Math.min(...at) - 1, hi = t.drums ? 7 : Math.max(...at) + 1, rows = hi - lo + 1, lane = el('div', 'doc-lane');
    name.append(el('b', '', t.name)); if (t.sound && t.sound !== 'INIT' && t.sound !== t.name) name.append(el('span', '', t.sound)); name.style.borderLeftColor = t.color;
    const g = svg('svg', { viewBox: `0 0 ${u.steps} ${rows}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': t.name + ': ' + t.notes.length + ' notes' });
    const every4 = u.steps <= 64 ? 4 : 16 * every; for (let x = 0; x < u.steps; x += every4) g.append(svg('line', { x1: x, x2: x, y1: 0, y2: rows, class: x % 16 ? 'thin' : '' }));
    for (const s of u.sections) if (s.at) g.append(svg('line', { x1: s.at, x2: s.at, y1: 0, y2: rows, class: 'cut' }));
    const wide = u.steps / 320; // (a hit is never thinner than can be seen)
    for (const x of t.notes) g.append(svg('rect', { x: num(x[0]), y: num(hi - x[1] + 0.08), width: num(Math.max(wide, x[2] - Math.min(0.15, x[2] * 0.1))), height: 0.84, fill: t.color, opacity: num(0.45 + 0.55 * x[3] / 127) }));
    lane.style.height = tall + 'px'; const h = el('i', 'doc-head'); lane.append(g, h); heads.push(h); row.append(name, lane); box.append(row);
  }
  return { el: box, steps: u.steps, tracks: u.tracks, head: at => { for (const h of heads) { h.style.display = at == null ? 'none' : 'block'; if (at != null) h.style.left = clamp(at / u.steps, 0, 1) * 100 + '%'; } } };
}

// ---------------------------------------------------------------- notes, steps, a wave
function staffOf(pat, o, width) {
  const box = el('div', 'doc-staff'), A = root.S88Abc; let out = '';
  try { const abc = A.patternToAbc(Object.assign({}, pat, { name: o.title || ' ' }), { title: o.title || ' ', key: o.key || 0, minor: /MINOR|DORIAN|PHRYGIAN/i.test(o.scale || ''), scale: o.scale || 'MAJOR', bpm: o.bpm || 120, isDrums: !!o.drums, dynamics: false });
    const r = A.renderAbc2Svg(abc, { width: Math.max(320, width) }); out = r && r.svg || ''; if (!out) out = (A.engrave(pat, { width: Math.max(320, width), key: o.key || 0 }) || {}).svg || ''; } catch (e) { out = ''; }
  if (out) box.innerHTML = out; else box.textContent = 'These notes cannot be written on a staff'; return box;
}
/** a song on staves: the first section's patterns of its pitched tracks */
function staff(song, width) {
  const box = el('div'), sc = (song.scenes || []).find(x => x.id === ((song.sections || [])[0] || {}).scene) || { pats: [] }; let n = 0;
  song.tracks.forEach((t, i) => { const p = t.patterns[(sc.pats || [])[i] == null ? 0 : sc.pats[i]]; if (!p || !p.notes.length || t.mode === 3 || n > 5) return; ++n; box.append(staffOf(p, { title: [t.name, t.patch && t.patch.name].filter(Boolean).join(': '), key: song.key, scale: song.scale, bpm: song.bpm }, width)); });
  if (!n) box.append(el('p', 'doc-none', 'There are no pitched notes to write down.')); return box;
}
const bare = notes => ({ name: '', len: Math.max(16, Math.ceil(Math.max(...notes.map(x => x.s + (x.l || 1))) / 16) * 16), notes: notes.map(x => ({ s: x.s, n: x.n, l: x.l || 1, v: x.v || 100 })) });
function hits(notes) {
  const len = bare(notes).len, box = el('div', 'doc-steps');
  for (const p of [...new Set(notes.map(x => x.n))].sort((a, b) => a - b)) { const on = Array.from({ length: len }, () => 0); for (const x of notes) if (x.n === p) on[Math.floor(x.s)] = x.v || 100; box.append(stepRow(on.map(v => v / 127), PADS[p])); }
  return box;
}
function stepRow(on, name) { const r = el('div', 'doc-step-row'); if (name) r.append(el('b', '', name)); const g = el('div', 'doc-step-cells'); g.style.gridTemplateColumns = 'repeat(' + on.length + ', minmax(0, 1fr))'; on.forEach((v, i) => { const c = el('i', v ? 'on' : i % 8 < 4 ? '' : 'alt'); if (v && v !== true) c.style.opacity = num(0.4 + 0.6 * v); g.append(c); }); r.append(g); return r; }
function wave(v) {
  const lo = Math.min(0, ...v), hi = Math.max(...v, lo + 1e-9), W = 600, H = 90, y = q => num(H - 4 - (q - lo) / (hi - lo) * (H - 8)), box = el('div', 'doc-wave');
  box.append(svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': v.length + ' numbers from ' + num(Math.min(...v)) + ' to ' + num(Math.max(...v)) }, svg('line', { x1: 0, x2: W, y1: y(0), y2: y(0) }), svg('polyline', { points: v.map((q, i) => num(i / (v.length - 1) * W) + ',' + y(q)).join(' ') })));
  return box;
}

// ---------------------------------------------------------------- an effect, as its signal graph
/** an `effect NAME ... end` block as { name, about, knobs: [{name, value, label}], nodes: [{id, kind, label}], wires: [[from, to]] } */
function graphOf(text) {
  const nodes = new Map(), wires = new Set(), knobs = [], now = { left: 'in L', right: 'in R' }, out = { name: '', about: '', knobs, nodes: [], wires: [] };
  const node = (id, kind, label) => { if (!nodes.has(id)) nodes.set(id, { id, kind, label: label || id }); return id; };
  const words = s => s.replace(/"[^"]*"/g, '').match(/[A-Za-z_]\w*/g) || [], wire = (a, b) => { if (a !== b) wires.add(a + '\n' + b); };
  let both = '';
  const feed = (expr, to) => { for (const w of new Set(words(expr))) for (const n of w === both ? ['left', 'right'] : [w]) if (n in now) wire(node(now[n], now[n].startsWith('in') ? 'in' : (nodes.get(now[n]) || { kind: 'step' }).kind), to); else if (nodes.has(n)) wire(n, to); };
  for (const raw of String(text).split('\n')) {
    const l = raw.replace(/("[^"]*")|#.*/g, '$1').trim(); let m;
    if ((m = /^effect\s+"?([^"]+)"?/.exec(l))) out.name = m[1]; else if ((m = /^about\s+"([^"]*)"/.exec(l))) out.about = m[1];
    else if ((m = /^knob\s+(\w+)\s*=\s*([\d.]+)/.exec(l))) { knobs.push({ name: m[1], value: +m[2], label: m[1] }); node(m[1], 'knob'); }
    else if ((m = /^control\s+(\w+)\s+"([^"]*)"/.exec(l))) { const k = knobs.find(x => x.name === m[1]); if (k) k.label = m[2]; }
    else if ((m = /^line\s+(\w+)/.exec(l))) node(m[1], 'delay'); else if ((m = /^state\s+(\w+)/.exec(l))) node(m[1], 'memory');
    else if ((m = /^for\s+(\w+)\s+in\s+stereo/.exec(l))) both = m[1];
    else if ((m = /^(\w*write|delay)\s*\(\s*(\w+)\s*,(.*)\)$/.exec(l)) && nodes.has(m[2])) feed(m[3], m[2]);
    else if ((m = /^(?:let\s+)?(\w+)\s*=\s*(.+)$/.exec(l)) && !/^(cube|signal|picture|switch|mark)$/.test(m[1])) {
      for (const n of m[1] === both ? ['left', 'right'] : [m[1]]) if (n === 'left' || n === 'right') { const id = node('out ' + (n === 'left' ? 'L' : 'R'), 'out'); feed(m[2], id); now[n] = id; } else { node(n, 'step'); feed(m[2], n); }
    }
  }
  out.nodes = [...nodes.values()]; out.wires = [...wires].map(w => w.split('\n')); return out;
}
function graph(text) {
  const g = graphOf(text), used = g.nodes.filter(n => g.wires.some(w => w.includes(n.id))), box = el('div', 'doc-graph'), col = new Map(), W = 92, H = 26, X = 124, Y = 36;
  const into = id => g.wires.filter(w => w[1] === id).map(w => w[0]), doing = new Set();
  const depth = id => { if (col.has(id)) return col.get(id); if (doing.has(id)) return -1; doing.add(id); const n = g.nodes.find(x => x.id === id), d = n.kind === 'delay' || n.kind === 'memory' ? 1 : n.kind === 'in' || n.kind === 'knob' ? 0 : 1 + Math.max(-1, ...into(id).map(depth)); doing.delete(id); col.set(id, d); return d; };
  used.forEach(n => depth(n.id)); const last = Math.max(1, ...used.filter(n => n.kind !== 'out').map(n => col.get(n.id))) + 1; used.forEach(n => { if (n.kind === 'out') col.set(n.id, last); });
  for (const n of used) if (n.kind === 'knob') col.set(n.id, Math.max(0, Math.min(...g.wires.filter(w => w[0] === n.id).map(w => col.get(w[1]))) - 1)); // (a knob stands by what it turns)
  const rows = {}, at = new Map(); for (const n of used.sort((a, b) => (a.kind === 'knob' ? 1 : 0) - (b.kind === 'knob' ? 1 : 0))) { const c = col.get(n.id), r = rows[c] = (rows[c] || 0) + 1; at.set(n.id, [6 + c * X, 6 + (r - 1) * Y]); }
  const high = Math.max(1, ...Object.values(rows)) * Y + 4, s = svg('svg', { width: 12 + last * X + W, height: high, viewBox: `0 0 ${12 + last * X + W} ${high}`, role: 'img', 'aria-label': 'What feeds what in ' + g.name + ': ' + g.wires.map(w => w.join(' to ')).join(', ') });
  for (const [a, b] of g.wires) { const p = at.get(a), q = at.get(b); if (!p || !q) continue; const x1 = p[0] + W, y1 = p[1] + H / 2, x2 = q[0], y2 = q[1] + H / 2, back = x2 <= x1 - W / 2;
    s.append(svg('path', { d: back ? `M${p[0] + W / 2} ${p[1] + H} C${p[0] + W / 2} ${p[1] + H + 24} ${q[0] + W / 2} ${q[1] + H + 24} ${q[0] + W / 2} ${q[1] + H}` : `M${x1} ${y1} C${x1 + 18} ${y1} ${x2 - 18} ${y2} ${x2} ${y2}`, class: back ? 'back' : g.nodes.find(n => n.id === a).kind === 'knob' ? 'turn' : '' })); }
  for (const n of used) { const [x, y] = at.get(n.id); const t = svg('text', { x: x + W / 2, y: y + 17 }); t.textContent = n.label.length > 13 ? n.label.slice(0, 12) + '…' : n.label; const tip = svg('title', {}); tip.textContent = n.label + ' (' + { in: 'the sound coming in', out: 'the sound going out', knob: 'a knob', delay: 'a delay line', memory: 'kept from one sample to the next', step: 'worked out each sample' }[n.kind] + ')'; s.append(svg('g', { class: 'n-' + n.kind }, tip, svg('rect', { x, y, width: W, height: H }), t)); }
  box.append(s); const k = el('div', 'doc-knobs'); for (const q of g.knobs) { const c = el('span', '', q.label + ' '); c.append(el('b', '', String(q.value))); k.append(c); } if (g.knobs.length) box.append(k);
  return box;
}

// ---------------------------------------------------------------- controls. set(value): moved; done: let go of
function drag(x, move) {
  x.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); x.focus({ preventScroll: true }); x.setPointerCapture(e.pointerId); const go = q => move(q, false), up = () => { x.removeEventListener('pointermove', go); x.removeEventListener('pointerup', up); x.removeEventListener('pointercancel', up); }; x.addEventListener('pointermove', go); x.addEventListener('pointerup', up); x.addEventListener('pointercancel', up); move(e, true); });
}
const arrows = (x, f) => x.addEventListener('keydown', e => { const dx = +(e.key === 'ArrowRight') - +(e.key === 'ArrowLeft'), dy = +(e.key === 'ArrowUp') - +(e.key === 'ArrowDown'); if (dx || dy) { e.preventDefault(); e.stopPropagation(); f(dx, dy, e.shiftKey); } });
const slid = (x, c) => { x.tabIndex = 0; x.setAttribute('role', 'slider'); x.setAttribute('aria-label', c.label); x.setAttribute('aria-valuemin', c.low); x.setAttribute('aria-valuemax', c.high); };
function dial(c, first, set) {
  const box = el('div', 'doc-dial'), s = svg('svg', { viewBox: '0 0 48 48' }), val = el('b'), arc = svg('path', { class: 'on' }), hand = svg('line', {}); slid(box, c); let v = c.value;
  const pt = (t, r) => { const a = (0.75 + t * 1.5) * Math.PI; return [num(24 + Math.cos(a) * r), num(24 + Math.sin(a) * r)]; }, path = t => { const a = pt(0, 19), b = pt(t, 19); return `M${a} A19 19 0 ${t > 2 / 3 ? 1 : 0} 1 ${b}`; };
  s.append(svg('path', { d: path(1) }), arc, svg('circle', { cx: 24, cy: 24, r: 12 }), hand); box.append(s, el('span', '', c.label), val);
  const paint = () => { const t = (v - c.low) / Math.max(1, c.high - c.low), a = pt(t, 12), b = pt(t, 4); arc.setAttribute('d', path(Math.max(0.001, t))); hand.setAttribute('x1', b[0]); hand.setAttribute('y1', b[1]); hand.setAttribute('x2', a[0]); hand.setAttribute('y2', a[1]); val.textContent = v; box.setAttribute('aria-valuenow', v); };
  const put = q => { q = Math.round(clamp(q, c.low, c.high)); if (q !== v) { v = q; paint(); set(v); } }; let y0 = 0, v0 = 0;
  drag(box, (e, down) => { if (down) { y0 = e.clientY - e.clientX; v0 = v; } else put(v0 + (y0 - (e.clientY - e.clientX)) / 140 * (c.high - c.low)); }); arrows(box, (dx, dy, big) => put(v + (dx || dy) * (big ? 10 : 1))); box.ondblclick = () => put(first.value); box.title = 'Drag up or down. Double-click: ' + first.value; paint(); return box;
}
function fader(c, first, set) {
  const box = el('div', 'doc-fader'), fill = el('i'), val = el('b'); slid(box, c); let v = c.value; box.append(fill, el('span', '', c.label), val);
  const paint = () => { fill.style.width = (v - c.low) / Math.max(1, c.high - c.low) * 100 + '%'; val.textContent = v; box.setAttribute('aria-valuenow', v); }, put = q => { q = Math.round(clamp(q, c.low, c.high)); if (q !== v) { v = q; paint(); set(v); } };
  drag(box, e => { const r = box.getBoundingClientRect(); put(c.low + (e.clientX - r.left) / r.width * (c.high - c.low)); }); arrows(box, (dx, dy, big) => put(v + (dx || dy) * (big ? 10 : 1))); box.ondblclick = () => put(first.value); paint(); return box;
}
function fit(cv) { const w = cv.clientWidth, h = cv.clientHeight, k = Math.min(2, root.devicePixelRatio || 1); if (!w || !h) return null; cv.width = Math.round(w * k); cv.height = Math.round(h * k); const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h }; }
function xy(c, first, set) {
  const box = el('div', 'doc-xy'), p = el('i'), lx = el('span', 'x', c.xlabel), ly = el('span', 'y', c.ylabel), val = el('b'); box.tabIndex = 0; box.setAttribute('role', 'group'); let v = c.value.slice(); box.append(p, lx, ly, val);
  const paint = () => { p.style.left = v[0] + '%'; p.style.top = 100 - v[1] + '%'; val.textContent = v[0] + ', ' + v[1]; box.setAttribute('aria-label', c.xlabel + ' ' + v[0] + ', ' + c.ylabel + ' ' + v[1]); }, put = (a, b) => { const q = [Math.round(clamp(a, 0, 100)), Math.round(clamp(b, 0, 100))]; if (q[0] !== v[0] || q[1] !== v[1]) { v = q; paint(); set(v.slice()); } };
  drag(box, e => { const r = box.getBoundingClientRect(); put((e.clientX - r.left) / r.width * 100, 100 - (e.clientY - r.top) / r.height * 100); }); arrows(box, (dx, dy, big) => put(v[0] + dx * (big ? 10 : 2), v[1] + dy * (big ? 10 : 2))); box.ondblclick = () => put(...first.value); paint(); return box;
}
function grid(c, rows, set) { // rows: [[name, [on]]]
  const box = el('div', 'doc-grid'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', c.label); if (c.label) box.append(el('span', 'doc-grid-title', c.label)); let paintTo = null;
  rows.forEach(([name, on], r) => { const row = el('div', 'doc-step-row'); if (name) row.append(el('b', '', name)); const cells = el('div', 'doc-step-cells'); cells.style.gridTemplateColumns = 'repeat(' + on.length + ', minmax(0, 1fr))';
    on.forEach((v, i) => { const b = el('button', v ? 'on' : i % 8 < 4 ? '' : 'alt'); b.type = 'button'; b.dataset.at = r + ',' + i; b.setAttribute('aria-pressed', String(!!v)); b.setAttribute('aria-label', (name || c.label) + ', step ' + (i + 1)); b.tabIndex = r || i ? -1 : 0; cells.append(b); }); row.append(cells); box.append(row); });
  const stop = b => { for (const q of box.querySelectorAll('button')) q.tabIndex = q === b ? 0 : -1; }; // (one Tab stop; the arrows go from step to step)
  box.addEventListener('focusin', e => { if (e.target.dataset.at) stop(e.target); });
  box.addEventListener('keydown', e => {
    const go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], Home: [0, -999], End: [0, 999] }[e.key]; if (!go || !e.target.dataset.at || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation();
    const [r, i] = e.target.dataset.at.split(',').map(Number), to = clamp(r + go[0], 0, rows.length - 1); box.querySelector(`[data-at="${to},${clamp(i + go[1], 0, rows[to][1].length - 1)}"]`).focus();
  });
  const flip = (b, to) => { const [r, i] = b.dataset.at.split(',').map(Number); if (!!rows[r][1][i] === to) return; rows[r][1][i] = to ? 1 : 0; b.classList.toggle('on', to); b.setAttribute('aria-pressed', String(to)); set(rows); };
  box.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || e.button) return; e.preventDefault(); b.focus({ preventScroll: true }); paintTo = b.getAttribute('aria-pressed') !== 'true'; flip(b, paintTo); const over = q => { const x = document.elementFromPoint(q.clientX, q.clientY), k = x && x.closest('button'); if (k && box.contains(k)) flip(k, paintTo); }, up = () => { removeEventListener('pointermove', over); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', over); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) flip(b, b.getAttribute('aria-pressed') !== 'true'); }); return box;
}
function cube(c, first, set) {
  const M = root.S88, box = el('div', 'doc-cube'), cv = el('canvas'), side = el('canvas'), cap = el('span'); let v = c.value.slice(), to = ''; cv.tabIndex = 0; cv.setAttribute('role', 'group'); cv.title = 'Drag in the cube for X and Y, the rail for Z'; box.append(cv, side, cap); const RAIL = 18;
  const shape = (w, h) => { const cw = w - RAIL, e = Math.max(14, Math.min((cw - 14) / 1.732, (h - 24) / 2)), sx = e * 0.866, sy = e * 0.5; return { cw, e, sx, sy, cx: cw / 2, cy: h / 2, at: (x, y, z) => [cw / 2 + (x - y) * sx, h / 2 + (x + y - 1) * sy - (z - 0.5) * e] }; };
  const paint = () => {
    cap.textContent = c.label + '  X ' + v[0] + '  Y ' + v[1] + '  Z ' + v[2]; cv.setAttribute('aria-label', cap.textContent);
    const f = fit(cv), q = fit(side); if (!f || !q) return; const { g, w, h } = f, S = shape(w, h), [x, y, z] = v.map(a => a / 127), css = getComputedStyle(box), ink = css.color, line = (a, b) => { g.beginPath(); g.moveTo(...S.at(...a)); g.lineTo(...S.at(...b)); g.stroke(); };
    g.strokeStyle = '#8C887C'; g.setLineDash([2, 2]); for (const b of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) line([0, 0, 0], b); g.setLineDash([]);
    g.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](...S.at(a, b, z))); g.closePath(); g.globalAlpha = 0.18; g.fillStyle = '#1D5BFF'; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#1D5BFF'; g.stroke(); line([x, 0, z], [x, 1, z]); line([0, y, z], [1, y, z]);
    g.strokeStyle = ink; for (const [a, b] of [[[1, 0, 0], [1, 1, 0]], [[1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[1, 0, 1], [1, 1, 1]], [[1, 1, 1], [0, 1, 1]], [[0, 1, 1], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[1, 1, 0], [1, 1, 1]], [[0, 1, 0], [0, 1, 1]]]) line(a, b);
    const p = S.at(x, y, z); g.fillStyle = '#FFB800'; g.fillRect(p[0] - 4.5, p[1] - 4.5, 9, 9); g.strokeRect(p[0] - 4.5, p[1] - 4.5, 9, 9); const ry = h - 9 - z * (h - 18); g.beginPath(); g.moveTo(S.cw + RAIL / 2, 9); g.lineTo(S.cw + RAIL / 2, h - 9); g.stroke(); g.fillRect(S.cw + 3, ry - 4, 12, 8); g.strokeRect(S.cw + 3, ry - 4, 12, 8);
    q.g.strokeStyle = '#8C887C'; q.g.beginPath(); q.g.moveTo(0, q.h / 2); q.g.lineTo(q.w, q.h / 2); q.g.stroke(); q.g.strokeStyle = '#1D5BFF'; q.g.lineWidth = 2; q.g.beginPath(); for (let i = 0; i <= q.w; ++i) { const s = M.cubeAt(c.table, v[0], v[1], i / q.w * 2 % 1, v[2]); q.g[i ? 'lineTo' : 'moveTo'](i, q.h / 2 - s * q.h * 0.42); } q.g.stroke();
  };
  const put = q => { q = q.map(a => Math.round(clamp(a, 0, 127))); if (String(q) !== String(v)) { v = q; paint(); set(v.slice()); } };
  drag(cv, (e, down) => { const r = cv.getBoundingClientRect(), S = shape(r.width, r.height), px = e.clientX - r.left, py = e.clientY - r.top; if (down) to = px > S.cw - 4 ? 'z' : 'xy'; if (to === 'z') return put([v[0], v[1], (r.height - 9 - py) / (r.height - 18) * 127]); const a = (px - S.cx) / S.sx, b = (py - S.cy + (v[2] / 127 - 0.5) * S.e) / S.sy; put([(a + b + 1) / 2 * 127, (b - a + 1) / 2 * 127, v[2]]); });
  arrows(cv, (dx, dy, big) => put(big ? [v[0], v[1], v[2] + (dx || dy) * 6] : [v[0] + dx * 6, v[1] + dy * 6, v[2]])); cv.ondblclick = () => put(first.value); const ready = () => { paint(); }; requestAnimationFrame(ready); if (M.tableBytes && !(M.TABLE_ROM || []).some(t => t.name === c.table)) setTimeout(ready, 1500); new ResizeObserver(paint).observe(cv); return box;
}
/** the control c as an element. first: what it was before anybody moved it; set(v): what here.values keeps for its key */
function control(c, first, set) {
  if (c.kind === 'knob') return dial(c, first, set); if (c.kind === 'slider') return fader(c, first, set); if (c.kind === 'xy') return xy(c, first, set); if (c.kind === 'cube') return cube(c, first, set);
  if (c.kind === 'steps') return grid(c, [['', c.value.slice()]], r => set(r[0][1].slice()));
  if (c.kind === 'grid') return grid(c, c.value.map((l, i) => [c.rows[i] || '', [...l.replace(/\|/g, '')].map(x => (x === '.' || x === '-' ? 0 : 1))]), r => set(r.map(x => x[1].map(v => (v ? 'x' : '.')).join(''))));
  if (c.kind === 'toggle') { const b = el('button', 'p-btn doc-toggle' + (c.value ? ' active' : ''), c.label); b.type = 'button'; b.setAttribute('aria-pressed', String(!!c.value)); b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('active', on); set(on); }; return b; }
  if (c.kind === 'choice') { const w = el('div', 'doc-choice'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', c.label); w.append(el('span', '', c.label)); if (c.options.length > 6) { const s = el('select', 'p-menu'); s.setAttribute('aria-label', c.label); c.options.forEach((o, i) => { const q = el('option', '', o); q.value = i; s.append(q); }); s.value = String(c.value); s.onchange = () => set(+s.value); w.append(s); return w; }
    c.options.forEach((o, i) => { const b = el('button', 'p-btn' + (i === c.value ? ' active' : ''), String(o)); b.type = 'button'; b.setAttribute('aria-pressed', String(i === c.value)); b.onclick = () => { w.querySelectorAll('button').forEach((q, k) => { q.classList.toggle('active', k === i); q.setAttribute('aria-pressed', String(k === i)); }); set(i); }; w.append(b); }); return w; }
  const w = el('label', 'doc-field', c.label + ' '), i = el('input'); i.value = String(c.value); i.maxLength = c.limit || 80; i.onchange = () => set(i.value); w.append(i); return w;
}
root.S88DocViews = { el, unroll, hasNotes, strip, staff, staffOf, bare, hits, stepRow, wave, graphOf, graph, control, pitchName };
})(typeof window !== 'undefined' ? window : globalThis);
